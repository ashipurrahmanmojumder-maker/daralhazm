import { gql } from "@apollo/client";

export const ReviewTypeDefs = gql`
  type ReviewAuthor {
    firstName: String!
    lastName: String!
    emailVerified: Boolean!
  }
  type Review {
    id: ID!
    userId: String!
    productId: String!
    rating: Int!
    comment: String!
    createdAt: String
    updatedAt: String
    user: ReviewAuthor!
  }

  input ReviewCreate {
    userId: String!
    productId: String!
    rating: Int!
    comment: String!
    slug: String!
  }

  type Query {
    reviews: [Review!]!
  }

  type Mutation {
    createReview(data: ReviewCreate!): Review!
  }
`;
