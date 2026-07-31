import { createTool } from '@mastra/core/tools'
import { z } from 'zod'

/**
 * 知识库查询工具
 * 根据用户问题查询电商知识库，返回相关解答
 */
export const knowledgeSearchTool = createTool({
  id: 'knowledge-search',
  description: '根据关键词或问题查询电商知识库，获取产品信息、服务政策、使用指南等',
  inputSchema: z.object({
    query: z.string().describe('用户的问题或搜索关键词'),
    category: z.enum(['产品', '物流', '退换货', '账户', '促销', '其他'])
      .optional()
      .describe('知识分类，可选：产品、物流、退换货、账户、促销、其他'),
  }),
  outputSchema: z.object({
    results: z.array(z.object({
      title: z.string(),
      content: z.string(),
      relevance: z.number(),
    })),
    totalCount: z.number(),
  }),
  execute: async ({ query, category }) => {
    const knowledgeBase: Record<string, Array<{ title: string; content: string; categories: string[] }>> = {
      product: [
        {
          title: '产品保修政策',
          content: '我们所有产品均提供12个月的免费保修服务。部分高端产品享受24个月保修。保修期内出现非人为损坏，可免费维修或更换。',
          categories: ['产品', '保修'],
        },
        {
          title: '产品规格查询',
          content: '您可以在商品详情页查看完整的产品规格参数表，包括尺寸、重量、颜色、材质等详细信息。如需要更详细的技术文档，请联系客服。',
          categories: ['产品', '规格'],
        },
        {
          title: '产品使用指南',
          content: '每件商品均附带详细的用户手册。您也可以在官网"支持中心"下载电子版手册，或观看产品使用视频教程。',
          categories: ['产品', '使用指南'],
        },
      ],
      logistics: [
        {
          title: '配送时效说明',
          content: '普通配送：下单后24-48小时内发货，预计3-5个工作日送达。加急配送：下单后4小时内发货，预计1-2个工作日送达（加收运费）。',
          categories: ['物流', '配送'],
        },
        {
          title: '运费计算规则',
          content: '全国包邮（偏远地区除外）。单笔订单满99元免运费，未满99元收取10元运费。偏远地区（西藏、新疆、青海等）需加收偏远地区附加费。',
          categories: ['物流', '运费'],
        },
        {
          title: '物流查询方式',
          content: '您可以通过以下方式查询物流状态：1）订单详情页点击"查看物流"；2）发送物流单号到官方微信公众号；3）拨打客服热线400-888-8888。',
          categories: ['物流', '查询'],
        },
      ],
      return: [
        {
          title: '7天无理由退换',
          content: '收货后7天内，商品完好无损（配件齐全、无使用痕迹），可申请无理由退换。部分定制商品、特殊商品不支持无理由退换。',
          categories: ['退换货', '政策'],
        },
        {
          title: '退换货流程',
          content: '1）登录账户进入"我的订单"；2）选择需要退换的订单，点击"申请退换货"；3）选择退换原因；4）提交申请后等待审核；5）审核通过后寄回商品；6）我们收到商品后处理退款或换货。',
          categories: ['退换货', '流程'],
        },
        {
          title: '退款方式',
          content: '原路退回至支付账户，一般3-7个工作日到账。支付方式不同，到账时间可能有所差异。大额退款可能需要额外审核时间。',
          categories: ['退换货', '退款'],
        },
      ],
      account: [
        {
          title: '账户注册指南',
          content: '点击右上角"注册"按钮，填写手机号获取验证码，设置密码后即可完成注册。支持手机号、邮箱两种注册方式。',
          categories: ['账户', '注册'],
        },
        {
          title: '密码找回方式',
          content: '登录页点击"忘记密码"，通过手机号或邮箱接收验证码，重新设置密码。为保证账户安全，建议定期更换密码并启用短信登录验证。',
          categories: ['账户', '密码'],
        },
        {
          title: '账户安全建议',
          content: '1）使用强密码（字母+数字+符号）；2）开启两步验证；3）不要在公共设备保存登录状态；4）定期检查账户活动记录；5）发现异常立即修改密码。',
          categories: ['账户', '安全'],
        },
      ],
      promotion: [
        {
          title: '优惠券使用规则',
          content: '每张优惠券限用一次，不可叠加使用。优惠券有有效期限制，过期自动作废。部分优惠券有最低消费门槛。优惠券不可提现或转赠。',
          categories: ['促销', '优惠券'],
        },
        {
          title: '会员等级权益',
          content: '普通会员：购物积分1倍。银卡会员：购物积分1.5倍，专属客服通道。金卡会员：购物积分2倍，免费加急配送，专属折扣。钻石会员：购物积分3倍，优先购买权，专属礼品。',
          categories: ['促销', '会员'],
        },
        {
          title: '积分获取与使用',
          content: '每消费1元获得1积分。100积分可抵1元使用。积分有效期为获得之日起12个月。积分可在结算页面选择使用，单笔订单最多抵扣30%。',
          categories: ['促销', '积分'],
        },
      ],
    }

    const allKnowledge = Object.values(knowledgeBase).flat()

    let results = allKnowledge.map((item) => {
      let relevance = 0
      const queryLower = query.toLowerCase()
      const titleLower = item.title.toLowerCase()
      const contentLower = item.content.toLowerCase()
      const categoriesText = item.categories.join(' ').toLowerCase()

      if (titleLower.includes(queryLower)) {
        relevance += 0.6
      }
      if (contentLower.includes(queryLower)) {
        relevance += 0.3
      }
      // 简单分词匹配
      const words = queryLower.split(/[，。、\s]+/).filter((w) => w.length > 1)
      words.forEach((word) => {
        if (titleLower.includes(word)) relevance += 0.1
        if (contentLower.includes(word)) relevance += 0.05
      })

      return {
        title: item.title,
        content: item.content,
        relevance,
      }
    })

    if (category) {
      results = results.filter((_, index) => {
        const item = allKnowledge[index]
        return item.categories.some((c) => c.includes(category))
      })
    }

    results.sort((a, b) => b.relevance - a.relevance)
    results = results.slice(0, 5)

    return {
      results,
      totalCount: results.length,
    }
  },
})
