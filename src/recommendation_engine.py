import heapq
from src.models import Product, User, Trie

class RecommendationEngine:
    def __init__(self):
        self.products = {}           # HashMap: product_id -> Product object
        self.users = {}              # HashMap: user_id -> User object
        self.category_index = {}     # HashMap: category_name -> list of product_ids (O(1) category access)
        self.search_trie = Trie()    # Trie for prefix-based product search autocomplete
        
        # User-Product Graph (Adjacency Lists for Collaborative Filtering)
        self.user_nodes = {}         # user_id -> dict(product_id -> interaction_score)
        self.product_nodes = {}      # product_id -> dict(user_id -> interaction_score)

    def add_product(self, product: Product):
        """Adds a product to the engine, updating indexes and the search trie."""
        self.products[product.product_id] = product
        
        # Update category index
        if product.category not in self.category_index:
            self.category_index[product.category] = []
        self.category_index[product.category].append(product.product_id)
        
        # Insert product name words into the Trie for autocomplete
        # E.g., "Wireless Headphones" will be indexed under "wireless" and "headphones"
        words = product.name.split()
        for word in words:
            # Clean non-alphanumeric chars
            clean_word = "".join(c for c in word if c.isalnum())
            if clean_word:
                self.search_trie.insert(clean_word, product.product_id)

    def add_user(self, user: User):
        """Adds a user to the engine."""
        self.users[user.user_id] = user
        self.user_nodes[user.user_id] = {}
        
        # Re-build graph nodes for existing interactions
        for pid in user.purchase_history:
            self.record_interaction(user.user_id, pid, "purchase")
        for pid, rating in user.ratings.items():
            self.record_interaction(user.user_id, pid, f"rating_{rating}")
        for pid in user.cart:
            self.record_interaction(user.user_id, pid, "cart")

    def record_interaction(self, user_id: str, product_id: str, interaction_type: str):
        """
        Updates the interaction weight in the User-Product graph.
        Weights represent interaction strength:
          - purchase: 5.0
          - rating: rating value (1.0 to 5.0)
          - cart: 3.0
          - search: 1.0
        """
        if user_id not in self.users or product_id not in self.products:
            return  # Invalid user or product
            
        weight = 1.0
        if interaction_type == "purchase":
            weight = 5.0
        elif interaction_type.startswith("rating_"):
            try:
                weight = float(interaction_type.split("_")[1])
            except ValueError:
                weight = 3.0
        elif interaction_type == "cart":
            weight = 3.0
        elif interaction_type == "search":
            weight = 1.0

        # Initialize graph node adjacency lists if missing
        if user_id not in self.user_nodes:
            self.user_nodes[user_id] = {}
        if product_id not in self.product_nodes:
            self.product_nodes[product_id] = {}

        # Accumulate weight or take the maximum of weights
        current_weight = self.user_nodes[user_id].get(product_id, 0.0)
        new_weight = max(current_weight, weight)
        self.user_nodes[user_id][product_id] = new_weight
        self.product_nodes[product_id][user_id] = new_weight

    # --- DSA SIMILARITY SCORING ---

    def calculate_jaccard_similarity(self, set_a: set, set_b: set) -> float:
        """Calculates Jaccard Similarity between two sets: Intersection / Union."""
        if not set_a or not set_b:
            return 0.0
        intersection = len(set_a.intersection(set_b))
        union = len(set_a.union(set_b))
        return intersection / union

    def calculate_product_similarity(self, pid1: str, pid2: str) -> float:
        """
        Calculates Content Similarity between two products based on:
        - Common tags (Jaccard similarity)
        - Category overlap (binary boost)
        - Price difference similarity
        """
        if pid1 not in self.products or pid2 not in self.products:
            return 0.0
        
        prod1 = self.products[pid1]
        prod2 = self.products[pid2]

        # 1. Jaccard similarity of tags
        tag_sim = self.calculate_jaccard_similarity(prod1.tags, prod2.tags)

        # 2. Category match boost
        cat_sim = 1.0 if prod1.category == prod2.category else 0.0

        # 3. Price similarity: 1 / (1 + |price1 - price2|)
        price_diff = abs(prod1.price - prod2.price)
        price_sim = 1.0 / (1.0 + 0.01 * price_diff)  # Scale price difference factor

        # Weighted hybrid similarity
        return (tag_sim * 0.5) + (cat_sim * 0.3) + (price_sim * 0.2)

    def calculate_user_similarity(self, uid1: str, uid2: str) -> float:
        """
        Calculates collaborative user similarity based on overlap of:
        - Purchase histories (Jaccard Similarity)
        - Similar rating patterns
        """
        if uid1 not in self.users or uid2 not in self.users:
            return 0.0
            
        user1 = self.users[uid1]
        user2 = self.users[uid2]

        purchase_sim = self.calculate_jaccard_similarity(user1.purchase_history, user2.purchase_history)
        
        # Rating correlation approximation
        common_ratings = set(user1.ratings.keys()).intersection(set(user2.ratings.keys()))
        rating_sim = 0.0
        if common_ratings:
            diffs = [abs(user1.ratings[pid] - user2.ratings[pid]) for pid in common_ratings]
            avg_diff = sum(diffs) / len(diffs)
            rating_sim = 1.0 / (1.0 + avg_diff)

        return (purchase_sim * 0.7) + (rating_sim * 0.3)

    # --- RECOMMENDATION ALGORITHMS ---

    def recommend_content_based(self, user_id: str, limit: int = 5) -> list:
        """
        Generates Content-Based Recommendations.
        Looks at the user's active history (purchased, cart, searched).
        Finds products that are highly similar to their profile but not yet purchased.
        Uses a Min-Heap of size 'limit' to maintain top-N recommendations in O(P log N).
        """
        if user_id not in self.users:
            return []

        user = self.users[user_id]
        
        # Build a profile of product IDs the user has interacted with
        user_interacted = set(user.purchase_history).union(set(user.cart))
        
        # If user has no interactions, we fall back to top rated in their search categories
        if not user_interacted:
            return self.recommend_popular(user_id, limit)

        # Map to keep track of accumulated similarity scores for candidate products
        candidate_scores = {}

        for interacted_pid in user_interacted:
            for candidate_pid, product in self.products.items():
                # Skip already purchased products
                if candidate_pid in user.purchase_history:
                    continue
                # Skip the interacted product itself
                if candidate_pid == interacted_pid:
                    continue

                sim = self.calculate_product_similarity(interacted_pid, candidate_pid)
                if sim > 0:
                    candidate_scores[candidate_pid] = candidate_scores.get(candidate_pid, 0.0) + sim

        # Max-Heap strategy implemented via heapq:
        # We push (-score, product_id) into a heap, and then pop 'limit' times.
        heap = []
        for pid, score in candidate_scores.items():
            # Calculate average similarity score across the interactions
            avg_score = score / len(user_interacted)
            heapq.heappush(heap, (-avg_score, pid))

        recommendations = []
        while heap and len(recommendations) < limit:
            neg_score, pid = heapq.heappop(heap)
            recommendations.append((pid, -neg_score))
            
        return recommendations

    def recommend_collaborative(self, user_id: str, limit: int = 5) -> list:
        """
        Generates Collaborative Filtering Recommendations (User-User).
        1. Find other users similar to this user.
        2. Aggregate products purchased/rated by those similar users.
        3. Rank products weighted by user similarity.
        4. Use a Priority Queue (Min-Heap) to retrieve Top N.
        """
        if user_id not in self.users:
            return []

        user = self.users[user_id]
        user_similarities = []

        # Find similarity with all other users
        for other_uid in self.users:
            if other_uid == user_id:
                continue
            sim = self.calculate_user_similarity(user_id, other_uid)
            if sim > 0:
                user_similarities.append((sim, other_uid))

        # Sort to find top-similar users (or use heap if user list is huge)
        user_similarities.sort(reverse=True, key=lambda x: x[0])
        top_similar_users = user_similarities[:5]  # Look at top 5 similar users

        if not top_similar_users:
            return []

        # Aggregate candidate products
        candidate_scores = {}
        for sim, other_uid in top_similar_users:
            other_user = self.users[other_uid]
            for pid in other_user.purchase_history:
                # Do not recommend what the target user already bought
                if pid in user.purchase_history:
                    continue
                
                # Weight score by user similarity and product average rating
                prod = self.products[pid]
                rating_factor = prod.average_rating if prod.ratings_count > 0 else 3.0
                score = sim * rating_factor
                
                candidate_scores[pid] = candidate_scores.get(pid, 0.0) + score

        # Build heap for ranking
        heap = []
        for pid, score in candidate_scores.items():
            heapq.heappush(heap, (-score, pid))

        recommendations = []
        while heap and len(recommendations) < limit:
            neg_score, pid = heapq.heappop(heap)
            recommendations.append((pid, -neg_score))

        return recommendations

    def recommend_popular(self, user_id: str, limit: int = 5) -> list:
        """
        Fallback recommendation engine based on global product ratings and popularity.
        Filters out already purchased products.
        """
        user = self.users.get(user_id)
        purchased = user.purchase_history if user else set()

        heap = []
        for pid, prod in self.products.items():
            if pid in purchased:
                continue
            # Popularity score is a hybrid of average rating and count
            popularity_score = prod.average_rating * (1.0 + 0.1 * min(prod.ratings_count, 20))
            heapq.heappush(heap, (-popularity_score, pid))

        recommendations = []
        while heap and len(recommendations) < limit:
            neg_score, pid = heapq.heappop(heap)
            recommendations.append((pid, -neg_score))

        return recommendations

    def recommend_hybrid(self, user_id: str, limit: int = 5) -> list:
        """
        Hybrid Recommendation Engine (Industry Practice):
        Combines:
        - 45% Content-Based Recommendations
        - 45% Collaborative Filtering Recommendations
        - 10% Popularity Fallback
        
        Returns Ranked list of (product_id, hybrid_score)
        """
        if user_id not in self.users:
            return self.recommend_popular("", limit)

        user = self.users[user_id]
        
        content_results = self.recommend_content_based(user_id, limit=limit*2)
        collab_results = self.recommend_collaborative(user_id, limit=limit*2)
        popular_results = self.recommend_popular(user_id, limit=limit*2)

        hybrid_scores = {}

        # 1. Integrate Content-Based scores (normalized to 0-1 range roughly)
        if content_results:
            max_c = max(x[1] for x in content_results) if content_results else 1.0
            for pid, score in content_results:
                norm_score = score / max_c if max_c > 0 else 0.0
                hybrid_scores[pid] = hybrid_scores.get(pid, 0.0) + (norm_score * 0.45)

        # 2. Integrate Collaborative scores
        if collab_results:
            max_col = max(x[1] for x in collab_results) if collab_results else 1.0
            for pid, score in collab_results:
                norm_score = score / max_col if max_col > 0 else 0.0
                hybrid_scores[pid] = hybrid_scores.get(pid, 0.0) + (norm_score * 0.45)

        # 3. Integrate Popularity scores
        if popular_results:
            max_p = max(x[1] for x in popular_results) if popular_results else 1.0
            for pid, score in popular_results:
                norm_score = score / max_p if max_p > 0 else 0.0
                hybrid_scores[pid] = hybrid_scores.get(pid, 0.0) + (norm_score * 0.10)

        # Remove already purchased products
        for pid in list(hybrid_scores.keys()):
            if pid in user.purchase_history:
                del hybrid_scores[pid]

        # Rank candidates using a Max-Heap
        heap = []
        for pid, score in hybrid_scores.items():
            heapq.heappush(heap, (-score, pid))

        recommendations = []
        while heap and len(recommendations) < limit:
            neg_score, pid = heapq.heappop(heap)
            recommendations.append((pid, -neg_score))

        return recommendations

    def get_category_recommendations(self, category: str, limit: int = 5) -> list:
        """Returns top rated products in a specific category using a Max-Heap."""
        if category not in self.category_index:
            return []

        product_ids = self.category_index[category]
        heap = []

        for pid in product_ids:
            prod = self.products[pid]
            # Priority score based on average rating and rating volume
            score = prod.average_rating
            heapq.heappush(heap, (-score, pid))

        recommendations = []
        while heap and len(recommendations) < limit:
            neg_score, pid = heapq.heappop(heap)
            recommendations.append((pid, -neg_score))

        return recommendations

    def autocomplete_search(self, prefix: str) -> list:
        """Uses the Trie to autocomplete search queries and returns matching Product objects."""
        matching_ids = self.search_trie.search_prefix(prefix)
        results = [self.products[pid] for pid in matching_ids if pid in self.products]
        # Sort results by average rating (Top rated first)
        results.sort(key=lambda x: x.average_rating, reverse=True)
        return results
