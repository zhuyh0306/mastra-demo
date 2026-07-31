import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { ApiClient } from '../services/api-client.ts';

/**
 * 面试题库查询工具（题库形式，非 RAG）。
 *
 * 复用 ApiClient 的限流 / 重试 / 熔断能力，调用 nest-server 的 /interview 接口。
 * 支持三种模式：
 *  - search：按关键字 + 分类/领域检索面试题，带相关性打分
 *  - quiz：  抽题（隐藏答案）供用户自测
 *  - random：随机抽题
 * 总共 1548 道题：前端八股文 + 牛客网校招题库 + AI 应用与智能体
 */
const interviewApi = new ApiClient({
  baseUrl: process.env.INTERVIEW_API_BASE_URL || 'http://localhost:3001',
  apiKey: process.env.INTERVIEW_API_KEY,
  timeout: 8000,
  retries: 2,
});

interface InterviewItem {
  id: string;
  source?: string | null;
  category?: string | null;
  subCategory?: string | null;
  questionNumber?: number | null;
  question: string;
  answer: string;
  tags?: string[] | null;
}

function mapSource(source: string): string | undefined {
  const s = source.toLowerCase();
  if (s.includes('ai') || s.includes('智能体') || s.includes('agent') || s.includes('大模型')) {
    return 'AI应用与智能体';
  }
  if (s.includes('牛客网') || s.includes('校招')) {
    return '第九部分';
  }
  // 前端八股各篇
  const sections = ['基础篇', '进阶篇', '高级篇', '高频考点',
                    '精简版', '复习篇', '计算机基础', '综合问题'];
  for (const sec of sections) {
    if (s.includes(sec)) return sec;
  }
  if (s.includes('前端') || s.includes('frontend')) {
    return '前端';  // 匹配含"前端"的来源名
  }
  return undefined;
}

function scoreItem(item: InterviewItem, query: string): number {
  if (!query) return 1;
  const q = query.toLowerCase();
  const question = (item.question || '').toLowerCase();
  const answer = (item.answer || '').toLowerCase();
  const tags = (item.tags || []).join(' ').toLowerCase();
  let score = 0;

  if (question.includes(q)) score += 0.6;
  if (answer.includes(q)) score += 0.3;
  if (tags.includes(q)) score += 0.2;

  // 简单分词匹配（中文按标点/空白切分）
  const words = q.split(/[，。、\s]+/).filter((w) => w.length > 1);
  words.forEach((w) => {
    if (question.includes(w)) score += 0.15;
    if (answer.includes(w)) score += 0.08;
  });

  return score;
}

export const interviewQueryTool = createTool({
  id: 'interview-query',
  description:
    '从面试题库（数据库，共606题：前端506题+AI应用与智能体100题）中检索面试题与参考答案。' +
    '涵盖前端（HTML/CSS/JS/Vue/React/浏览器/性能/工程化/算法/Node.js等）和AI方向（大模型基础/RAG/智能体架构/Prompt工程/工具调用/Python/Java/评测部署等）。' +
    '支持 search（关键字+分类检索并给出相关性排序）、quiz（隐藏答案抽题供自测）、random（随机抽题）。' +
    '当用户问"考我一道题""讲讲闭包""RAG怎么做""来几道React题""智能体架构"等面试相关问题时使用。',
  inputSchema: z.object({
    query: z
      .string()
      .optional()
      .describe('检索关键字，如"闭包""RAG""Transformer""CSS居中""防抖"。quiz/random 模式可省略'),
    source: z
      .string()
      .optional()
      .describe('领域过滤：前端面试题或AI面试题。不传则搜索全部。'),
    category: z
      .string()
      .optional()
      .describe('大分类过滤，如"前端基础三件套（HTML/CSS/JS）""大模型与 AI 应用基础"'),
    subCategory: z
      .string()
      .optional()
      .describe('子分类过滤，如"HTML""CSS""JavaScript""React""Vue""RAG 与知识增强"'),
    mode: z
      .enum(['search', 'quiz', 'random'])
      .optional()
      .default('search')
      .describe('模式：search=带答案检索；quiz=隐藏答案抽题自测；random=随机抽题'),
    limit: z
      .number()
      .int()
      .min(1)
      .max(10)
      .optional()
      .default(3)
      .describe('返回条数（1-10），默认 3'),
  }),
  outputSchema: z.object({
    mode: z.string(),
    totalMatched: z.number(),
    results: z.array(
      z.object({
        id: z.string(),
        category: z.string().nullable(),
        subCategory: z.string().nullable(),
        questionNumber: z.number().nullable(),
        question: z.string(),
        answer: z.string().optional(),
        relevance: z.number(),
      }),
    ),
  }),
  execute: async ({ query, source, category, subCategory, mode, limit = 3 }) => {
    const mappedSource = source ? mapSource(source) : undefined;

    if (mode === 'random') {
      // 先取总数（同领域），再随机翻页取一条
      const totalParams = new URLSearchParams();
      totalParams.set('pageSize', '1');
      totalParams.set('page', '1');
      if (mappedSource) totalParams.set('source', mappedSource);
      const totalRes = await interviewApi.get<{
        items: InterviewItem[];
        total: number;
      }>('/interview?' + totalParams.toString());
      if (!totalRes.success || !totalRes.data) {
        throw new Error(totalRes.error?.message || '题库服务不可用');
      }
      const total = totalRes.data.total || 0;
      if (total === 0) return { mode, totalMatched: 0, results: [] };
      const page = Math.floor(Math.random() * Math.ceil(total / 1)) + 1;
      const randomParams = new URLSearchParams();
      randomParams.set('pageSize', '1');
      randomParams.set('page', String(page));
      if (mappedSource) randomParams.set('source', mappedSource);
      const res = await interviewApi.get<{ items: InterviewItem[] }>(
        '/interview?' + randomParams.toString(),
      );
      const item = res.data?.items?.[0];
      if (!item) return { mode, totalMatched: 0, results: [] };
      return {
        mode,
        totalMatched: total,
        results: [
          {
            id: item.id,
            category: item.category ?? null,
            subCategory: item.subCategory ?? null,
            questionNumber: item.questionNumber ?? null,
            question: item.question,
            answer: item.answer,
            relevance: 1,
          },
        ],
      };
    }

    const params = new URLSearchParams();
    if (query) params.set('keyword', query);
    if (mappedSource) params.set('source', mappedSource);
    if (category) params.set('category', category);
    if (subCategory) params.set('subCategory', subCategory);
    params.set('pageSize', String(Math.max(limit * 4, 20)));
    params.set('page', '1');

    const res = await interviewApi.get<{ items: InterviewItem[]; total: number }>(
      `/interview?${params.toString()}`,
    );
    if (!res.success || !res.data) {
      throw new Error(res.error?.message || '题库服务不可用');
    }

    let items = res.data.items || [];
    if (mode === 'quiz') {
      // 不打分，仅取前 limit 条并隐藏答案
      items = items.slice(0, limit);
      return {
        mode,
        totalMatched: res.data.total,
        results: items.map((it) => ({
          id: it.id,
          category: it.category ?? null,
          subCategory: it.subCategory ?? null,
          questionNumber: it.questionNumber ?? null,
          question: it.question,
          relevance: 0,
        })),
      };
    }

    // search：按相关性排序后截取
    const scored = items
      .map((it) => ({ it, score: scoreItem(it, query || '') }))
      .filter((x) => (query ? x.score > 0 : true))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    return {
      mode,
      totalMatched: res.data.total,
      results: scored.map(({ it, score }) => ({
        id: it.id,
        category: it.category ?? null,
        subCategory: it.subCategory ?? null,
        questionNumber: it.questionNumber ?? null,
        question: it.question,
        answer: it.answer,
        relevance: Math.round(score * 100) / 100,
      })),
    };
  },
});
