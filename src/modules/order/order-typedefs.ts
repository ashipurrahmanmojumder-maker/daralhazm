import { gql } from "@apollo/client";

export const OrderTypeDefs = gql`
  enum PaymentMethod {
    STRIPE
    COD
  }

  enum PaymentStatus {
    PENDING
    PAID
    FAILED
    REFUNDED
  }

  enum DeliveryType {
    STANDARD
    EXPRESS
    SCHEDULED
  }

  enum OrderStatus {
    PENDING
    PROCESSING
    SHIPPED
    DELIVERED
    CANCELLED
  }

  input OrderItemInput {
    productId: String!
    quantity: Int!
    price: Float!
    size: String
    color: String
  }

  input CreateOrderInput {
    checkoutAttemptId: String!
    userId: String
    isGuest: Boolean
    firstName: String!
    lastName: String!
    email: String!
    phone: String!
    address: String!
    city: String!
    emirate: String!
    postalCode: String

    paymentMethod: PaymentMethod!
    stripePaymentId: String
    cardLast4: String

    deliveryType: DeliveryType!
    deliveryDate: String
    deliveryTime: String
    codFee: Float
    deliveryCost: Float
    vatAmount: Float
    discount: Float
    specialInstructions: String

    items: [OrderItemInput!]!
    couponCode: String
    hasGiftCard: Boolean
    giftCardFee: Float
    giftCardSize: String
    giftCardTheme: String
    giftRecipient: String
    giftSender: String
    giftMessage: String
    totalAmount: Float!
  }

  type AnalyticsPurchaseItem {
    item_id: String!
    price: Float!
    quantity: Int!
    discount: Float
  }

  type AnalyticsPurchase {
    transaction_id: String!
    currency: String!
    value: Float!
    tax: Float!
    shipping: Float!
    items: [AnalyticsPurchaseItem!]!
  }

  type Order {
    id: ID!
    analyticsPurchase: AnalyticsPurchase
    userId: String
    firstName: String!
    lastName: String!
    email: String!
    phone: String!
    address: String!
    city: String!
    emirate: String!
    postalCode: String

    paymentMethod: PaymentMethod!
    paymentStatus: PaymentStatus
    stripePaymentId: String
    cardLast4: String

    deliveryType: DeliveryType!
    deliveryDate: String
    deliveryTime: String
    codFee: Float
    deliveryCost: Float
    vatAmount: Float
    discount: Float
    
    # Gift Card
    hasGiftCard: Boolean
    giftCardFee: Float
    giftCardSize: String
    giftCardTheme: String
    giftRecipient: String
    giftSender: String
    giftMessage: String

    specialInstructions: String

    status: OrderStatus
    totalAmount: Float!
    createdAt: String
    updatedAt: String

    items: [OrderItem!]!
    couponUsage: CouponUsage
  }

  type OrderItem {
    id: String!
    productId: String!
    quantity: Int!
    price: Float!
    size: String
    color: String
    product: Product!
  }
  type OrderStats {
    totalOrders: Int!
    pending: Int!
    processing: Int!
    cancelled: Int!
    shipped: Int!
    delivered: Int!
    revenue: Float!
  }

  type AdminOrderSummary {
    id: ID!
    firstName: String!
    lastName: String!
    status: OrderStatus!
    paymentMethod: PaymentMethod!
    paymentStatus: PaymentStatus!
    totalAmount: Float!
    createdAt: String!
    deliveryDate: String
  }

  type AdminOrderPage {
    total: Int!
    rows: [AdminOrderSummary!]!
  }

  type Query {
    adminOrderPage(page: Int!, search: String!, status: OrderStatus): AdminOrderPage!
    allOrders: [Order!]!
    orderStats: OrderStats!
    orderById(id: ID!, email: String): Order
    ordersByUser(userId: String!): [Order!]!
  }

  type Mutation {
    createOrder(input: CreateOrderInput!): Order!
    updateOrder(id: ID!, input: CreateOrderInput!): Order!
    updateOrderStatus(id: ID!, status: OrderStatus!): Order!
  }
`;
