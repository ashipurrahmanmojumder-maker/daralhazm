import { gql } from "@apollo/client";

export const SubscribeTypeDefs = gql`
  type SubscriptionReceipt {
    accepted: Boolean!
  }

  input SubscribeInput {
    email: String!
  }

  type Mutation {
    createSubscriber(input: SubscribeInput!): SubscriptionReceipt!
    unsubscribeSubscriber(input: SubscribeInput!): SubscriptionReceipt!
  }
`;
