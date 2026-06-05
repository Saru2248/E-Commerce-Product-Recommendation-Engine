class Product:
    def __init__(self, product_id: str, name: str, category: str, price: float, tags: list, average_rating: float = 0.0, ratings_count: int = 0):
        self.product_id = product_id
        self.name = name
        self.category = category
        self.price = price
        self.tags = set(tags) if tags else set()
        self.average_rating = average_rating
        self.ratings_count = ratings_count

    def update_rating(self, new_rating: float):
        """Recalculates average rating when a user adds a new rating."""
        total_rating_sum = self.average_rating * self.ratings_count
        self.ratings_count += 1
        self.average_rating = round((total_rating_sum + new_rating) / self.ratings_count, 2)

    def to_dict(self):
        return {
            "product_id": self.product_id,
            "name": self.name,
            "category": self.category,
            "price": self.price,
            "tags": list(self.tags),
            "average_rating": self.average_rating,
            "ratings_count": self.ratings_count
        }

    @classmethod
    def from_dict(cls, data: dict):
        return cls(
            product_id=data["product_id"],
            name=data["name"],
            category=data["category"],
            price=data["price"],
            tags=data.get("tags", []),
            average_rating=data.get("average_rating", 0.0),
            ratings_count=data.get("ratings_count", 0)
        )


class User:
    def __init__(self, user_id: str, username: str):
        self.user_id = user_id
        self.username = username
        self.purchase_history = set()  # Set of product_ids for O(1) membership check
        self.search_history = []       # List of search query strings (ordered by time)
        self.cart = []                 # List of product_ids currently in cart
        self.ratings = {}              # Dict mapping product_id -> rating (float)

    def add_to_cart(self, product_id: str):
        if product_id not in self.cart:
            self.cart.append(product_id)

    def remove_from_cart(self, product_id: str):
        if product_id in self.cart:
            self.cart.remove(product_id)

    def purchase_cart(self):
        """Converts all cart items into purchase history and clears the cart."""
        for product_id in self.cart:
            self.purchase_history.add(product_id)
        purchased_items = list(self.cart)
        self.cart.clear()
        return purchased_items

    def add_search(self, query: str):
        self.search_history.append(query)
        # Keep search history limit to 10 to simulate real-world storage optimization
        if len(self.search_history) > 10:
            self.search_history.pop(0)

    def add_rating(self, product_id: str, rating: float):
        self.ratings[product_id] = rating

    def to_dict(self):
        return {
            "user_id": self.user_id,
            "username": self.username,
            "purchase_history": list(self.purchase_history),
            "search_history": self.search_history,
            "cart": self.cart,
            "ratings": self.ratings
        }

    @classmethod
    def from_dict(cls, data: dict):
        user = cls(user_id=data["user_id"], username=data["username"])
        user.purchase_history = set(data.get("purchase_history", []))
        user.search_history = data.get("search_history", [])
        user.cart = data.get("cart", [])
        user.ratings = data.get("ratings", {})
        return user


class TrieNode:
    def __init__(self):
        self.children = {}  # Char -> TrieNode
        self.is_end_of_word = False
        self.product_ids = set()  # Store product IDs matching this word/phrase


class Trie:
    """Trie structure for product search autocomplete."""
    def __init__(self):
        self.root = TrieNode()

    def insert(self, word: str, product_id: str):
        node = self.root
        for char in word.lower():
            if char not in node.children:
                node.children[char] = TrieNode()
            node = node.children[char]
            node.product_ids.add(product_id) # Store product_id along the path for easy prefix matching
        node.is_end_of_word = True

    def search_prefix(self, prefix: str) -> set:
        """Returns all product IDs matching the prefix."""
        node = self.root
        for char in prefix.lower():
            if char not in node.children:
                return set()
            node = node.children[char]
        
        # We can collect all product IDs recursively from this node
        return self._collect_product_ids(node)

    def _collect_product_ids(self, node: TrieNode) -> set:
        results = set(node.product_ids)
        for child in node.children.values():
            results.update(self._collect_product_ids(child))
        return results
