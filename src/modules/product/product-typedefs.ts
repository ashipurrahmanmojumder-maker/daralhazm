import { gql } from "@apollo/client";

export const ProductTypeDefs = gql`
  enum ProductStatus {
    draft
    active
    archived
  }

  input ProductDimensionInput {
    weight: Float!
    length: Float!
    width: Float!
    height: Float!
  }

  type ProductDimension {
    weight: Float!
    length: Float!
    width: Float!
    height: Float!
  }

  type CloudinaryImage {
    publicId: String!
    altEn: String
    altAr: String
    url: String!
  }

  input CloudinaryImageInput {
    publicId: String!
    altEn: String
    altAr: String
    url: String!
  }
  type variantOptions {
    id: ID!
    name: String!
    values: [String!]!
  }
  input variantOptionsInput {
    name: String
    values: [String]
  }
  type Product {
    id: String!
    createdAt: String!
    updatedAt: String!

    # Basic Information
    name: String!
    slug: String!
    description: String!
    shortDescription: String!
    category: String!
    subcategory: String!
    tags: [String!]!

    # Pricing
    price: Float!
    compareAtPrice: Float!
    costPerItem: Float!

    # Inventory
    sku: String
    barcode: String
    trackQuantity: Boolean!
    quantity: Int!
    lowStockThreshold: Int!

    # Shipping
    requiresShipping: Boolean!
    weight: Float
    dimensions: ProductDimension

    # Images
    images: [CloudinaryImage!]!
    featuredImage: Int!

    # SEO
    seoTitle: String!
    seoDescription: String!
    seoKeywords: [String!]!

    # Status
    status: ProductStatus!
    featured: Boolean!

    # Delivery
    deliveryZones: [String!]!
    deliveryTime: String!
    freeDeliveryThreshold: Float!

    # Product Features
    giftWrapping: Boolean!
    personalization: Boolean!
    careInstructions: String
    occasions: [String!]!
    Review: [Review!]
    variantOptions: [variantOptions!]
    hasVariants: Boolean!
  }

  input ProductInput {
    # Basic Information
    id: String
    name: String
    slug: String
    description: String
    shortDescription: String
    category: String
    subcategory: String
    tags: [String!]

    # Pricing
    price: Float
    compareAtPrice: Float
    costPerItem: Float

    # Inventory
    sku: String
    barcode: String
    trackQuantity: Boolean
    quantity: Int
    lowStockThreshold: Int

    # Shipping
    requiresShipping: Boolean
    weight: Float
    dimensions: ProductDimensionInput

    # Images
    images: [CloudinaryImageInput!]
    featuredImage: Int

    # SEO
    seoTitle: String
    seoDescription: String
    seoKeywords: [String!]

    # Status
    status: ProductStatus
    featured: Boolean

    # Delivery
    deliveryZones: [String!]
    deliveryTime: String
    freeDeliveryThreshold: Float

    # Product Features
    giftWrapping: Boolean
    personalization: Boolean
    careInstructions: String
    variantOptions: [variantOptionsInput!]
    hasVariants: Boolean
    occasions: [String!]
    createdAt: String
    updatedAt: String
  }

  input ProductEditVersion {
    id: String!
    updatedAt: String!
    quantity: Int!
  }

  input ProductFilter {
    featured: Boolean
  }

  type Query {
    products(where: ProductFilter): [Product!]!
    productBySlug(slug: String!): Product
    adminProducts: [Product!]!
    adminProductBySlug(slug: String!): Product
  }

  type Mutation {
    createProduct(data: ProductInput!): Product!
    updateProduct(slug: String!, data: ProductInput!, expected: ProductEditVersion): Product!
    deleteProduct(slug: String!): Product
  }
`;
