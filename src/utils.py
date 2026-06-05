import json
import os
from src.models import Product, User

DATA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "data"))
PRODUCTS_FILE = os.path.join(DATA_DIR, "products.json")
USERS_FILE = os.path.join(DATA_DIR, "users.json")

def create_sample_data_files():
    """Generates initial sample data files if they do not exist."""
    if not os.path.exists(DATA_DIR):
        os.makedirs(DATA_DIR)

    # 1. Product Dataset
    if not os.path.exists(PRODUCTS_FILE):
        products = [
            # Electronics
            {"product_id": "P101", "name": "Wireless Noise Cancelling Headphones", "category": "Electronics", "price": 199.99, "tags": ["wireless", "audio", "bluetooth", "noise-cancelling"], "average_rating": 4.7, "ratings_count": 120},
            {"product_id": "P102", "name": "Mechanical Gaming Keyboard", "category": "Electronics", "price": 89.99, "tags": ["keyboard", "gaming", "mechanical", "wired", "rgb"], "average_rating": 4.5, "ratings_count": 85},
            {"product_id": "P103", "name": "Ergonomic Wireless Mouse", "category": "Electronics", "price": 49.99, "tags": ["mouse", "wireless", "ergonomic", "bluetooth"], "average_rating": 4.3, "ratings_count": 64},
            {"product_id": "P104", "name": "4K Ultra HD Smart Monitor", "category": "Electronics", "price": 349.99, "tags": ["monitor", "display", "4k", "gaming", "hdmi"], "average_rating": 4.6, "ratings_count": 45},
            {"product_id": "P105", "name": "Portable Power Bank 20000mAh", "category": "Electronics", "price": 29.99, "tags": ["power-bank", "portable", "charger", "usb-c"], "average_rating": 4.2, "ratings_count": 210},

            # Fitness
            {"product_id": "P201", "name": "Non-Slip Yoga Mat", "category": "Fitness", "price": 24.99, "tags": ["yoga", "exercise", "non-slip", "mat", "home-gym"], "average_rating": 4.8, "ratings_count": 150},
            {"product_id": "P202", "name": "Adjustable Dumbbells Set (20kg)", "category": "Fitness", "price": 119.99, "tags": ["dumbbells", "weights", "strength", "adjustable", "home-gym"], "average_rating": 4.6, "ratings_count": 92},
            {"product_id": "P203", "name": "Smart Fitness Tracker Watch", "category": "Fitness", "price": 79.99, "tags": ["fitness-tracker", "watch", "smart", "heart-rate", "bluetooth"], "average_rating": 4.4, "ratings_count": 180},
            {"product_id": "P204", "name": "Insulated Stainless Steel Water Bottle", "category": "Fitness", "price": 19.99, "tags": ["water-bottle", "insulated", "gym", "steel"], "average_rating": 4.7, "ratings_count": 320},

            # Home & Kitchen
            {"product_id": "P301", "name": "Instant Pot 7-in-1 Multi-Cooker", "category": "Home & Kitchen", "price": 89.99, "tags": ["cooker", "kitchen", "multi-cooker", "appliance", "instant-pot"], "average_rating": 4.8, "ratings_count": 450},
            {"product_id": "P302", "name": "Electric Gooseneck Drip Kettle", "category": "Home & Kitchen", "price": 59.99, "tags": ["kettle", "coffee", "tea", "kitchen", "electric"], "average_rating": 4.5, "ratings_count": 115},
            {"product_id": "P303", "name": "Automatic Espresso Machine", "category": "Home & Kitchen", "price": 499.99, "tags": ["espresso", "coffee", "machine", "kitchen", "automatic"], "average_rating": 4.7, "ratings_count": 55},
            {"product_id": "P304", "name": "Air Fryer XL 5.8 Quart", "category": "Home & Kitchen", "price": 99.99, "tags": ["air-fryer", "fryer", "kitchen", "appliance", "healthy"], "average_rating": 4.6, "ratings_count": 280},

            # Books
            {"product_id": "P401", "name": "Introduction to Algorithms (CLRS)", "category": "Books", "price": 85.00, "tags": ["algorithms", "dsa", "textbook", "education", "coding"], "average_rating": 4.9, "ratings_count": 98},
            {"product_id": "P402", "name": "Clean Code", "category": "Books", "price": 37.99, "tags": ["clean-code", "programming", "software", "development", "best-practices"], "average_rating": 4.8, "ratings_count": 142},
            {"product_id": "P403", "name": "Designing Data-Intensive Applications", "category": "Books", "price": 45.00, "tags": ["system-design", "architecture", "data", "software", "advanced"], "average_rating": 4.9, "ratings_count": 75},
            {"product_id": "P404", "name": "Atomic Habits", "category": "Books", "price": 16.99, "tags": ["self-help", "habits", "productivity", "psychology", "best-seller"], "average_rating": 4.8, "ratings_count": 850}
        ]
        with open(PRODUCTS_FILE, "w", encoding="utf-8") as f:
            json.dump(products, f, indent=4)

    # 2. User Dataset
    if not os.path.exists(USERS_FILE):
        users = [
            {
                "user_id": "U1001",
                "username": "alex_techie",
                "purchase_history": ["P101", "P103"],
                "search_history": ["headphones", "mouse", "wireless", "dsa"],
                "cart": ["P102"],
                "ratings": {"P101": 5.0, "P103": 4.0}
            },
            {
                "user_id": "U1002",
                "username": "fitness_freak",
                "purchase_history": ["P201", "P204"],
                "search_history": ["yoga mat", "water bottle", "gym weights"],
                "cart": ["P203"],
                "ratings": {"P201": 5.0, "P204": 4.5}
            },
            {
                "user_id": "U1003",
                "username": "chef_sophie",
                "purchase_history": ["P301", "P304"],
                "search_history": ["cooker", "air fryer", "espresso machine"],
                "cart": [],
                "ratings": {"P301": 4.8, "P304": 4.6}
            },
            {
                "user_id": "U1004",
                "username": "dsa_student",
                "purchase_history": ["P401", "P402"],
                "search_history": ["algorithms", "clean code", "system design", "keyboard"],
                "cart": ["P403", "P102"],
                "ratings": {"P401": 5.0, "P402": 4.8}
            },
            {
                "user_id": "U1005",
                "username": "casual_shopper",
                "purchase_history": [],
                "search_history": ["kettle", "power bank"],
                "cart": [],
                "ratings": {}
            }
        ]
        with open(USERS_FILE, "w", encoding="utf-8") as f:
            json.dump(users, f, indent=4)


def load_data(engine):
    """Loads products and users from files and populates the Recommendation Engine."""
    create_sample_data_files()

    # Load products
    with open(PRODUCTS_FILE, "r", encoding="utf-8") as f:
        products_data = json.load(f)
        for p_dict in products_data:
            product = Product.from_dict(p_dict)
            engine.add_product(product)

    # Load users
    with open(USERS_FILE, "r", encoding="utf-8") as f:
        users_data = json.load(f)
        for u_dict in users_data:
            user = User.from_dict(u_dict)
            engine.add_user(user)


def save_data(engine):
    """Saves current engine state back to the JSON files."""
    # Save products
    products_list = [p.to_dict() for p in engine.products.values()]
    with open(PRODUCTS_FILE, "w", encoding="utf-8") as f:
        json.dump(products_list, f, indent=4)

    # Save users
    users_list = [u.to_dict() for u in engine.users.values()]
    with open(USERS_FILE, "w", encoding="utf-8") as f:
        json.dump(users_list, f, indent=4)


def generate_recommendation_report(engine, user_id: str, before_rec: list, after_rec: list, action_taken: str):
    """Generates and saves a detailed recommendation report showing before/after behavior."""
    outputs_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "outputs"))
    if not os.path.exists(outputs_dir):
        os.makedirs(outputs_dir)
        
    report_file = os.path.join(outputs_dir, f"recommendation_report_{user_id}.txt")
    user = engine.users[user_id]
    
    with open(report_file, "w", encoding="utf-8") as f:
        f.write("="*70 + "\n")
        f.write(f"E-COMMERCE RECOMMENDATION ENGINE - EVALUATION REPORT\n")
        f.write("="*70 + "\n\n")
        f.write(f"User Profile:\n")
        f.write(f"  - User ID: {user_id}\n")
        f.write(f"  - Username: {user.username}\n")
        f.write(f"  - Purchase History: {list(user.purchase_history)}\n")
        f.write(f"  - Current Cart: {user.cart}\n")
        f.write(f"  - Search History: {user.search_history}\n\n")
        
        f.write("-"*70 + "\n")
        f.write("RECOMMENDATIONS BEFORE ACTIVITY\n")
        f.write("-"*70 + "\n")
        if not before_rec:
            f.write("  No recommendations generated (Using Fallback Popular Items).\n")
        else:
            for idx, (pid, score) in enumerate(before_rec, 1):
                prod = engine.products[pid]
                f.write(f"  {idx}. [{pid}] {prod.name} | Category: {prod.category} | Price: ${prod.price} | Rating: {prod.average_rating} (Score: {score:.4f})\n")
        
        f.write("\n" + "-"*70 + "\n")
        f.write(f"USER ACTIVITY SIMULATED: {action_taken}\n")
        f.write("-"*70 + "\n\n")
        
        f.write("-"*70 + "\n")
        f.write("RECOMMENDATIONS AFTER ACTIVITY\n")
        f.write("-"*70 + "\n")
        if not after_rec:
            f.write("  No recommendations generated.\n")
        else:
            for idx, (pid, score) in enumerate(after_rec, 1):
                prod = engine.products[pid]
                f.write(f"  {idx}. [{pid}] {prod.name} | Category: {prod.category} | Price: ${prod.price} | Rating: {prod.average_rating} (Score: {score:.4f})\n")
        
        f.write("\n" + "="*70 + "\n")
        f.write(f"Report generated successfully. Saved in outputs/recommendation_report_{user_id}.txt\n")
        f.write("="*70 + "\n")
        
    return report_file
