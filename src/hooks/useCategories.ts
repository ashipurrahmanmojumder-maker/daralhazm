import { useQuery } from "@tanstack/react-query";
import { Category } from "../modules/category/categoryTypes";

const GRAPHQL_ENDPOINT = "/api/graphql"; // change this to your actual endpoint

export const useCategories = (
  selectedFields: string[] = [],
  enabled = true
) => {
  return useQuery({
    queryKey: ["categories", selectedFields],
    enabled,
    queryFn: async (): Promise<Category[]> => {
      const fields =
        selectedFields.length > 0
          ? selectedFields.join(" ")
          : `id name description imageUrl`;

      const query = `
        query GetCategories {
          categories {
            ${fields}
          }
        }
      `;

      const res = await fetch(GRAPHQL_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });

      const json = await res.json();

      if (json.errors) {
        throw new Error(json.errors[0].message);
      }

      return json.data.categories;
    },
  });
};
