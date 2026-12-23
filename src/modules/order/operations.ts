import { gql } from "@apollo/client";

// Input types for order items
export const CREATE_ORDER = gql`
  mutation CreateOrder($input: CreateOrderInput!) {
    createOrder(input: $input) {
      id
    }
  }
`;
const orderDetailFields = gql`
  fragment OrderDetailFields on Order {
    id
    firstName
    lastName
    email
    phone
    address
    city
    emirate
    postalCode
    paymentMethod
    paymentStatus
    cardLast4
    deliveryType
    deliveryDate
    deliveryTime
    deliveryCost
    codFee
    discount
    vatAmount
    specialInstructions
    status
    totalAmount
    createdAt
    hasGiftCard
    giftCardFee
    giftCardSize
    giftCardTheme
    giftRecipient
    giftSender
    giftMessage
    items {
      id
      quantity
      price
      size
      color
      product {
        name
      }
    }
  }
`;

export const GET_ORDER_BY_ID = gql`
  query getOrderById($id: ID!, $email: String) {
    orderById(id: $id, email: $email) { ...OrderDetailFields }
  }
  ${orderDetailFields}
`;

export const GET_ADMIN_ORDER_BY_ID = gql`
  query GetAdminOrderById($id: ID!) {
    orderById(id: $id) {
      ...OrderDetailFields
      items { product { featuredImage images { url } } }
    }
  }
  ${orderDetailFields}
`;

export const GET_ORDER_BY_ID_WITH_ANALYTICS = gql`
  query getOrderByIdWithAnalytics($id: ID!, $email: String) {
    orderById(id: $id, email: $email) {
      ...OrderDetailFields
      analyticsPurchase {
        transaction_id currency value tax shipping
        items { item_id price quantity discount }
      }
    }
  }
  ${orderDetailFields}
`;
// export const GET_ORDER_BY_ID = gql`
//   query GetOrderById($id: ID!) {
//     orderById(id: $id) {
//       id
//       userId
//       firstName
//       lastName
//       email
//       phone
//       address
//       city
//       emirate
//       postalCode
//       paymentMethod
//       paymentStatus
//       stripePaymentId
//       cardLast4
//       deliveryType
//       deliveryDate
//       deliveryTime
//       specialInstructions
//       status
//       totalAmount
//       createdAt
//       updatedAt
//       items {
//         id
//         quantity
//         price
//         product {
//           name
//         }
//       }
//     }
//   }
// `;

export const GET_ORDERS_BY_USER = gql`
  query GetOrdersByUser($userId: String!) {
    ordersByUser(userId: $userId) {
      id
      totalAmount
      status
      createdAt
      paymentStatus
      paymentMethod
      items {
        id
        productId
        quantity
        price
        size
        color
        product {
          id
          name
          # images
          slug
          price
        }
      }
    }
  }
`;

//  userId
//     firstName
//     lastName
//     email
//     phone
//     address
//     city
//     emirate
//     postalCode

//     paymentMethod
//     stripePaymentId
//     cardLast4

//     deliveryType
//     deliveryDate
//     deliveryTime
//     specialInstructions

//     totalAmount
//     items {
//       productId
//       quantity
//       price
//     }
