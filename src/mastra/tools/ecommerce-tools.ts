import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import { ecommerceApi } from '../services/ecommerce-api.ts'

/**
 * 电商后端 API 客户端（演示 LLM API 集成：封装 / 限流 / 重试 / 熔断 / 监控）。
 * 使用共享单例 ecommerceApi：仅当配置了 ECOMMERCE_API_BASE_URL 时才真正调用后端；
 * 未配置时各工具回退到内置 mock 数据，保证 demo 可直接运行。
 * 限流、熔断与监控指标由该单例统一维护（详见 services/api-client.ts）。
 */

/**
 * 订单查询工具
 * 查询用户的订单状态、订单详情
 */
export const orderQueryTool = createTool({
  id: 'order-query',
  description: '查询用户的订单信息，包括订单状态、订单详情、商品信息等',
  inputSchema: z.object({
    orderId: z.string().optional().describe('订单号，可选。如不提供则查询用户最近的订单'),
    status: z.enum(['pending', 'paid', 'shipped', 'completed', 'cancelled', 'all'])
      .optional()
      .describe('订单状态过滤：pending(待付款)、paid(已付款)、shipped(已发货)、completed(已完成)、cancelled(已取消)、all(全部)'),
    userId: z.string().optional().default('user_001').describe('用户ID，默认为 user_001'),
  }),
  outputSchema: z.object({
    orders: z.array(z.object({
      orderId: z.string(),
      status: z.string(),
      statusText: z.string(),
      totalAmount: z.number(),
      createdAt: z.string(),
      items: z.array(z.object({
        name: z.string(),
        quantity: z.number(),
        price: z.number(),
      })),
    })),
    totalCount: z.number(),
  }),
  execute: async ({ orderId, status = 'all', userId }) => {
    // ---- 真实后端接入点（配置 ECOMMERCE_API_BASE_URL 后生效，否则走下方 mock）----
    // 此处调用会实际触发 ApiClient 的限流 / 重试 / 监控；后端返回异常时回退 mock。
    if (process.env.ECOMMERCE_API_BASE_URL) {
      try {
        const qs = new URLSearchParams({ userId: userId ?? 'user_001' })
        if (orderId) qs.set('orderId', orderId)
        if (status !== 'all') qs.set('status', status)
        const res = await ecommerceApi.get<{ orders: unknown[]; totalCount: number }>(
          `/orders?${qs.toString()}`,
        )
        if (res.success && res.data) return res.data as never
        console.warn('[order-query] 后端返回失败，回退 mock:', res.error?.message)
      } catch (e) {
        console.warn('[order-query] 后端调用异常，回退 mock:', (e as Error).message)
      }
    }

    const mockOrders = [
      {
        orderId: 'ORD20260728001',
        status: 'shipped',
        statusText: '已发货',
        totalAmount: 299.00,
        createdAt: '2026-07-28 10:30:00',
        items: [
          { name: '无线蓝牙耳机 Pro', quantity: 1, price: 299.00 },
        ],
      },
      {
        orderId: 'ORD20260727002',
        status: 'paid',
        statusText: '已付款',
        totalAmount: 1580.00,
        createdAt: '2026-07-27 14:20:00',
        items: [
          { name: '智能手表 S5', quantity: 1, price: 1299.00 },
          { name: '硅胶表带', quantity: 1, price: 89.00 },
          { name: '钢化膜', quantity: 2, price: 96.00 },
        ],
      },
      {
        orderId: 'ORD20260726003',
        status: 'completed',
        statusText: '已完成',
        totalAmount: 699.00,
        createdAt: '2026-07-26 09:15:00',
        items: [
          { name: '便携充电宝 20000mAh', quantity: 1, price: 299.00 },
          { name: 'USB-C 快充线', quantity: 2, price: 39.00 },
        ],
      },
      {
        orderId: 'ORD20260725004',
        status: 'pending',
        statusText: '待付款',
        totalAmount: 4599.00,
        createdAt: '2026-07-25 16:45:00',
        items: [
          { name: '机械键盘 Pro', quantity: 1, price: 3999.00 },
          { name: '键帽套装', quantity: 1, price: 399.00 },
          { name: '键盘清洁套装', quantity: 1, price: 199.00 },
        ],
      },
      {
        orderId: 'ORD20260720005',
        status: 'cancelled',
        statusText: '已取消',
        totalAmount: 299.00,
        createdAt: '2026-07-20 11:00:00',
        items: [
          { name: '手机壳', quantity: 1, price: 99.00 },
          { name: '屏幕保护膜', quantity: 2, price: 100.00 },
        ],
      },
    ]

    let orders = mockOrders

    if (orderId) {
      orders = orders.filter((o) => o.orderId.toLowerCase().includes(orderId.toLowerCase()))
    }

    if (status !== 'all') {
      orders = orders.filter((o) => o.status === status)
    }

    return {
      orders,
      totalCount: orders.length,
    }
  },
})

/**
 * 物流查询工具
 * 查询订单的物流状态
 */
export const logisticsQueryTool = createTool({
  id: 'logistics-query',
  description: '查询订单的物流配送状态，包括当前位置、预计送达时间等',
  inputSchema: z.object({
    orderId: z.string().describe('订单号'),
    trackNumber: z.string().optional().describe('物流单号（可选）'),
  }),
  outputSchema: z.object({
    orderId: z.string(),
    carrier: z.string(),
    trackNumber: z.string(),
    status: z.string(),
    statusText: z.string(),
    estimatedDelivery: z.string(),
    trackingHistory: z.array(z.object({
      time: z.string(),
      description: z.string(),
      location: z.string().optional(),
    })),
  }),
  execute: async ({ orderId, trackNumber }) => {
    // ---- 真实后端接入点（配置 ECOMMERCE_API_BASE_URL 后生效，否则走下方 mock）----
    if (process.env.ECOMMERCE_API_BASE_URL) {
      try {
        const res = await ecommerceApi.get<unknown>(`/logistics/${encodeURIComponent(orderId)}`)
        if (res.success && res.data) return res.data as never
        console.warn('[logistics-query] 后端返回失败，回退 mock:', res.error?.message)
      } catch (e) {
        console.warn('[logistics-query] 后端调用异常，回退 mock:', (e as Error).message)
      }
    }

    const mockLogistics: Record<string, {
      carrier: string
      trackNumber: string
      status: string
      statusText: string
      estimatedDelivery: string
      trackingHistory: Array<{ time: string; description: string; location?: string }>
    }> = {
      'ORD20260728001': {
        carrier: '顺丰速运',
        trackNumber: 'SF1234567890123',
        status: 'in_transit',
        statusText: '运输中',
        estimatedDelivery: '2026-07-30',
        trackingHistory: [
          { time: '2026-07-28 18:30:00', description: '快件已到达【上海浦东集散中心】', location: '上海市' },
          { time: '2026-07-28 14:20:00', description: '快件已从【上海嘉定营业部】发出', location: '上海市' },
          { time: '2026-07-28 10:30:00', description: '快件已揽收', location: '上海嘉定营业部' },
        ],
      },
      'ORD20260727002': {
        carrier: '京东物流',
        trackNumber: 'JD9876543210987',
        status: 'delivered',
        statusText: '已送达',
        estimatedDelivery: '2026-07-28',
        trackingHistory: [
          { time: '2026-07-28 09:15:00', description: '快件已送达，签收人：本人签收', location: '北京市朝阳区' },
          { time: '2026-07-28 07:30:00', description: '快件已到达【北京朝阳配送站】', location: '北京市' },
          { time: '2026-07-27 22:00:00', description: '快件已从【北京转运中心】发出', location: '北京市' },
        ],
      },
    }

    const logistics = mockLogistics[orderId] || {
      carrier: '顺丰速运',
      trackNumber: trackNumber || 'SF' + Math.random().toString(36).substring(2, 15).toUpperCase(),
      status: 'not_found',
      statusText: '暂无物流信息',
      estimatedDelivery: '预计3-5个工作日送达',
      trackingHistory: [
        { time: '2026-07-28 10:00:00', description: '订单已创建，等待发货', location: '仓库' },
      ],
    }

    return {
      orderId,
      ...logistics,
    }
  },
})

/**
 * 优惠券查询工具
 * 查询用户可用的优惠券
 */
export const couponQueryTool = createTool({
  id: 'coupon-query',
  description: '查询用户当前可用的优惠券列表，包括优惠券金额、有效期、使用条件等',
  inputSchema: z.object({
    userId: z.string().optional().default('user_001').describe('用户ID，默认为 user_001'),
    type: z.enum(['all', 'available', 'expired'])
      .optional()
      .default('all')
      .describe('优惠券类型：all(全部)、available(可用)、expired(已过期)'),
  }),
  outputSchema: z.object({
    coupons: z.array(z.object({
      id: z.string(),
      name: z.string(),
      amount: z.number(),
      minPurchase: z.number(),
      expireDate: z.string(),
      status: z.string(),
      conditions: z.string().optional(),
    })),
    totalCount: z.number(),
  }),
  execute: async ({ userId, type = 'all' }) => {
    // ---- 真实后端接入点（配置 ECOMMERCE_API_BASE_URL 后生效，否则走下方 mock）----
    if (process.env.ECOMMERCE_API_BASE_URL) {
      try {
        const qs = new URLSearchParams({ userId: userId ?? 'user_001', type: type ?? 'all' })
        const res = await ecommerceApi.get<unknown>(`/coupons?${qs.toString()}`)
        if (res.success && res.data) return res.data as never
        console.warn('[coupon-query] 后端返回失败，回退 mock:', res.error?.message)
      } catch (e) {
        console.warn('[coupon-query] 后端调用异常，回退 mock:', (e as Error).message)
      }
    }

    const mockCoupons = [
      {
        id: 'CP001',
        name: '满200减30元',
        amount: 30,
        minPurchase: 200,
        expireDate: '2026-08-31',
        status: 'available',
        conditions: '全场商品可用',
      },
      {
        id: 'CP002',
        name: '新人专享50元',
        amount: 50,
        minPurchase: 100,
        expireDate: '2026-08-15',
        status: 'available',
        conditions: '仅限新用户首单',
      },
      {
        id: 'CP003',
        name: '品类满减券',
        amount: 100,
        minPurchase: 500,
        expireDate: '2026-09-30',
        status: 'available',
        conditions: '仅限数码品类',
      },
      {
        id: 'CP004',
        name: '限时折扣券',
        amount: 20,
        minPurchase: 0,
        expireDate: '2026-07-29',
        status: 'available',
        conditions: '全场商品9折优惠',
      },
      {
        id: 'CP005',
        name: '已过期优惠券',
        amount: 15,
        minPurchase: 100,
        expireDate: '2026-06-30',
        status: 'expired',
        conditions: '全场商品可用',
      },
    ]

    const now = new Date()
    let coupons = mockCoupons.map((c) => ({
      ...c,
      status: new Date(c.expireDate) < now ? 'expired' : 'available',
    }))

    if (type === 'available') {
      coupons = coupons.filter((c) => c.status === 'available')
    } else if (type === 'expired') {
      coupons = coupons.filter((c) => c.status === 'expired')
    }

    return {
      coupons,
      totalCount: coupons.length,
    }
  },
})
