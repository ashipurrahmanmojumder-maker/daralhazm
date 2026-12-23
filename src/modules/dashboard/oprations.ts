import { gql } from "@apollo/client";

export const DASHBOARD_METRICS = gql`
  query GetDashboard($timeRange: Int) {
    dashboardMetrics(timeRange: $timeRange) {
      totalRevenue
      averagePaidOrderValue
      confirmedRefundAmount
      revenueGrowth
      paidOrders
      paidCouponOrders
      totalOrders
      ordersGrowth
      activeProducts
      totalCustomers
      pendingOrders
      lowStockItems
      newReviews
      completedToday
      recentOrders {
        id
        total
        status
        createdAt
        customer {
          name
        }
        items {
          quantity
          product {
            name
          }
        }
      }
      topProducts {
        id
        name
        sales
        revenue
      }
    }
  }
`;
