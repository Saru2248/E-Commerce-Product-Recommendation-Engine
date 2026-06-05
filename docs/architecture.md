# System Architecture: E-Commerce Product Recommendation Engine

This document outlines the technical design, data structures, algorithm flow, and interaction patterns of the E-Commerce Product Recommendation Engine.

---

## 1. System Overview

The engine acts as a backend recommendation agent, which ingests product listings, category mappings, and user interaction histories (searches, carts, ratings, purchases) and runs high-performance matching algorithms to output customized shopping suggestions.

```
       [Raw Datasets] (JSON)
              │
              ▼
   ┌──────────────────────┐
   │    Data Ingestion    │
   └──────────┬───────────┘
              │ (Populate Core Data Structures)
              ▼
   ┌────────────────────────────────────────────────────────┐
   │                 In-Memory Database                     │
   │                                                        │
   │  - Product Map (ID -> Object)                          │
   │  - User Map (ID -> Object)                             │
   │  - Category Index (Category -> list of Product IDs)    │
   │  - Search Autocomplete Trie (Prefix Tree)              │
   │  - User-Product Bipartite Graph (Adjacency Lists)      │
   └──────────────────────────┬─────────────────────────────┘
                              │
                  ┌───────────┴───────────┐
                  ▼                       ▼
       ┌─────────────────────┐ ┌─────────────────────┐
       │   Content Filtering │ │    Collaborative    │
       │       Engine        │ │  Filtering Engine   │
       └──────────┬──────────┘ └──────────┬──────────┘
                  │                       │
                  └───────────┬───────────┘
                              ▼
                   ┌─────────────────────┐
                   │    Hybrid Engine    │
                   └──────────┬──────────┘
                              │ (Heap Rank Filter)
                              ▼
                   ┌─────────────────────┐
                   │ Top-N Output list   │
                   └─────────────────────┘
```

---

## 2. Data Structures & Complexity Analysis

To achieve production-grade performance, we utilize specific core Data Structures to optimize retrieval and computation.

### A. HashMaps (Dictionaries)
*   **`products` (Product ID -> Product)**: Provides $O(1)$ lookup for details when displaying lists or calculating similarity.
*   **`users` (User ID -> User)**: Allows $O(1)$ access to any user profile, including purchase history and carts.
*   **`category_index` (Category -> List of Product IDs)**: Indexes products by category. Retrieving candidates for category-wise recommendation takes $O(1)$ average time.

### B. User-Product Bipartite Interaction Graph
*   Represented as two reciprocal Adjacency Lists:
    *   `user_nodes`: `user_id -> HashMap(product_id -> interaction_weight)`
    *   `product_nodes`: `product_id -> HashMap(user_id -> interaction_weight)`
*   This represents a bipartite graph where edges connect users to products with weight values. 
*   **Time Complexity**: Accessing connections of a node takes $O(1)$ average time.
*   **Space Complexity**: $O(U + P + E)$ where $E$ is the number of interactions.

### C. Trie (Prefix Tree)
*   Used for prefix-based autocompletion of search queries in the CLI.
*   Each node contains a hash map of children characters and a list of matching `product_ids` that pass through this prefix.
*   **Time Complexity**: Inserting a word of length $L$ takes $O(L)$ time. Searching matching suffixes for prefix length $L$ takes $O(L + K)$ where $K$ is the number of matching products, which is far superior to scanning all products in the catalog ($O(P \times L)$).

### D. Priority Queue / Heap
*   Used to extract the Top-N recommendations. Instead of sorting the entire catalog of candidates (which is $O(P \log P)$ where $P$ is the number of products), we push candidates into a binary heap and extract $N$ times, taking $O(P \log N)$ time and $O(N)$ space.

---

## 3. Algorithm Details

### A. Jaccard Similarity Score
For content tags and user purchase history comparisons:
$$\text{Jaccard}(A, B) = \frac{|A \cap B|}{|A \cup B|}$$

In code:
```python
def calculate_jaccard_similarity(self, set_a: set, set_b: set) -> float:
    if not set_a or not set_b:
        return 0.0
    return len(set_a.intersection(set_b)) / len(set_a.union(set_b))
```

### B. Content-Based Recommendation Flow
1. Fetch target user's interaction profile (purchased products + cart items).
2. For each interacted product, fetch similar products using content similarity (Jaccard tag matching + price similarity + category boost).
3. Aggregate similarity scores for candidate products, excluding items already purchased.
4. Pass candidate products to a Min-Heap of size $N$ to return the top recommendations.

### C. Collaborative Filtering Flow
1. Fetch target user's purchase history.
2. Find similar users by calculating Jaccard similarity of their purchase history sets.
3. Select the Top-5 most similar users.
4. Collect all products purchased by these similar users that the target user has not bought yet.
5. Rank these products by weighting:
   $$\text{Score} = \text{UserSimilarity} \times \text{ProductAverageRating}$$
6. Extract the top recommendations using a Priority Queue.

### D. Hybrid Recommendation Flow
Combines Content-Based, Collaborative, and Global Popularity:
$$\text{HybridScore}(P) = 0.45 \times \text{ContentScore}(P) + 0.45 \times \text{CollabScore}(P) + 0.10 \times \text{PopularityScore}(P)$$
Already purchased products are filtered out, and candidates are ranked using a Max-Heap.
