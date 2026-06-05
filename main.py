import os
import sys

# Reconfigure stdout to support UTF-8 encoding on Windows consoles
try:
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    pass

from src.models import Product, User
from src.recommendation_engine import RecommendationEngine
from src.utils import load_data, save_data, generate_recommendation_report

# ANSI Colors for Premium CLI Experience
CLEAR = "\033[H\033[2J"
RESET = "\033[0m"
BOLD = "\033[1m"
UNDERLINE = "\033[4m"

# Palette
CYAN = "\033[36m"
GREEN = "\033[32m"
YELLOW = "\033[33m"
RED = "\033[31m"
BLUE = "\033[34m"
MAGENTA = "\033[35m"

# Backgrounds
BG_CYAN = "\033[46m\033[30m"
BG_GREEN = "\033[42m\033[30m"
BG_BLUE = "\033[44m\033[37m"

def print_header(title):
    print(CLEAR)
    print(CYAN + BOLD + "="*80)
    print(f" {title.center(78)} ")
    print("="*80 + RESET)

def press_any_key():
    input(YELLOW + "\nPress Enter to return to the menu..." + RESET)

def display_product_list(products, title="Product Catalog"):
    print(BOLD + CYAN + f"\n=== {title} ===" + RESET)
    print(f"{'ID':<6} | {'Product Name':<38} | {'Category':<15} | {'Price':<8} | {'Rating':<6}")
    print("-" * 80)
    for p in products:
        print(f"{p.product_id:<6} | {p.name[:38]:<38} | {p.category:<15} | ${p.price:<7.2f} | {p.average_rating:<3.1f} ★")
    print("-" * 80)

def run_web_dashboard():
    import http.server
    import socketserver
    import webbrowser
    import threading
    import time
    
    PORT = 8000
    web_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "web"))
    
    class DualHandler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=web_dir, **kwargs)
            
    attempts = 0
    server = None
    while attempts < 10:
        try:
            server = socketserver.TCPServer(("", PORT), DualHandler)
            break
        except OSError:
            PORT += 1
            attempts += 1
            
    if not server:
        print("\033[31mCould not start server. Ports occupied.\033[0m")
        return
        
    print("\033[36m" + "="*80)
    print(f" WEB DASHBOARD SERVER RUNNING AT: http://localhost:{PORT}")
    print(" Automatically opening your default web browser...")
    print(" Press Ctrl+C in this terminal window to stop the server.")
    print("="*80 + "\033[0m")
    
    def open_browser():
        time.sleep(1.0)
        webbrowser.open(f"http://localhost:{PORT}")
        
    threading.Thread(target=open_browser, daemon=True).start()
    
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n\033[32mWeb server stopped. Exiting...\033[0m")
        try:
            server.server_close()
        except Exception:
            pass

def main():
    print(CLEAR)
    print(CYAN + BOLD + "="*80)
    print("     🛒 E-COMMERCE PRODUCT RECOMMENDATION ENGINE (DSA PORTFOLIO)")
    print("="*80 + RESET)
    print(f"[{CYAN}1{RESET}] {BOLD}Launch Interactive Web Dashboard (HTML/CSS/JS){RESET}")
    print(f"[{CYAN}2{RESET}] {BOLD}Run Classic Terminal CLI Dashboard{RESET}")
    print(f"[{CYAN}3{RESET}] {BOLD}Exit{RESET}")
    print("-"*80)
    
    startup_choice = input(BOLD + YELLOW + "Select start mode (1-3): " + RESET).strip()
    
    if startup_choice == "1":
        run_web_dashboard()
        sys.exit(0)
    elif startup_choice == "3":
        print(GREEN + "Exiting. Thank you!" + RESET)
        sys.exit(0)
        
    engine = RecommendationEngine()
    load_data(engine)
    
    current_user_id = "U1001"  # Default user
    
    while True:
        print_header("🛒 E-COMMERCE PRODUCT RECOMMENDATION ENGINE (DSA PORTFOLIO)")
        print(BOLD + f"Active User: {GREEN}{engine.users[current_user_id].username} ({current_user_id}){RESET}")
        print("-"*80)
        print(f"[{CYAN}1{RESET}] {BOLD}Switch User / Register New User{RESET}")
        print(f"[{CYAN}2{RESET}] {BOLD}View Product Catalog (Category-wise or Full){RESET}")
        print(f"[{CYAN}3{RESET}] {BOLD}Product Search (with Prefix Autocomplete - TRIE){RESET}")
        print(f"[{CYAN}4{RESET}] {BOLD}Interactive User Actions (Search, Cart, Purchase, Rate){RESET}")
        print(f"[{CYAN}5{RESET}] {BOLD}Get Personalized Recommendations (DSA Algos){RESET}")
        print(f"[{CYAN}6{RESET}] {BOLD}Explore User-Product Graph (Collaborative Nodes){RESET}")
        print(f"[{CYAN}7{RESET}] {BOLD}Run Simulation & Generate Before/After Report{RESET}")
        print(f"[{CYAN}8{RESET}] {BOLD}Save & Exit{RESET}")
        print("-"*80)
        
        choice = input(BOLD + YELLOW + "Select an option (1-8): " + RESET).strip()
        
        if choice == "1":
            print_header("USER MANAGEMENT")
            print(BOLD + "Existing Users:" + RESET)
            for uid, user in engine.users.items():
                print(f"  - {BOLD}{uid}{RESET}: {user.username} | Purchases: {len(user.purchase_history)} | Cart: {len(user.cart)}")
            
            print("\n[S] Switch to an existing user")
            print("[R] Register a new user")
            sub_choice = input(YELLOW + "Choose option (S/R): " + RESET).strip().upper()
            
            if sub_choice == "S":
                uid = input("Enter User ID: ").strip()
                if uid in engine.users:
                    current_user_id = uid
                    print(GREEN + f"\nSwitched active user to: {engine.users[uid].username}" + RESET)
                else:
                    print(RED + "User ID not found!" + RESET)
            elif sub_choice == "R":
                new_uid = f"U{1000 + len(engine.users) + 1}"
                username = input("Enter username: ").strip()
                if username:
                    new_user = User(new_uid, username)
                    engine.add_user(new_user)
                    current_user_id = new_uid
                    print(GREEN + f"\nRegistered successfully! Active user is now: {username} ({new_uid})" + RESET)
                else:
                    print(RED + "Invalid username!" + RESET)
            press_any_key()
            
        elif choice == "2":
            print_header("PRODUCT CATALOG")
            categories = list(engine.category_index.keys())
            print(BOLD + "Available Categories:" + RESET)
            print("  [0] View All Products")
            for idx, cat in enumerate(categories, 1):
                print(f"  [{idx}] {cat}")
            
            try:
                cat_idx = int(input(YELLOW + "\nSelect Category (0-4): " + RESET).strip())
                if cat_idx == 0:
                    display_product_list(engine.products.values(), "All Products")
                elif 1 <= cat_idx <= len(categories):
                    cat_name = categories[cat_idx - 1]
                    p_ids = engine.category_index[cat_name]
                    products = [engine.products[pid] for pid in p_ids]
                    display_product_list(products, f"Category: {cat_name}")
                else:
                    print(RED + "Invalid index selection!" + RESET)
            except ValueError:
                print(RED + "Please enter a valid number!" + RESET)
            press_any_key()

        elif choice == "3":
            print_header("PRODUCT SEARCH WITH AUTOCOMPLETE (TRIE)")
            print(BOLD + "Type a prefix search query (e.g., 'wire', 'ke', 'coo', 'cl'):" + RESET)
            prefix = input("Search prefix: ").strip()
            
            if prefix:
                matches = engine.autocomplete_search(prefix)
                if matches:
                    print(GREEN + f"\nFound {len(matches)} product(s) matching prefix '{prefix}':" + RESET)
                    display_product_list(matches, f"Search Autocomplete Results for '{prefix}'")
                    
                    # Allow user to interact with a search result
                    interact = input(YELLOW + "\nWould you like to view a product? Enter Product ID or press Enter to skip: " + RESET).strip().upper()
                    if interact in engine.products:
                        prod = engine.products[interact]
                        print_header(f"PRODUCT DETAILS - {prod.name}")
                        print(f"ID: {prod.product_id}")
                        print(f"Category: {prod.category}")
                        print(f"Price: ${prod.price}")
                        print(f"Rating: {prod.average_rating} ★ ({prod.ratings_count} ratings)")
                        print(f"Tags: {', '.join(prod.tags)}")
                        
                        # Add interaction
                        engine.record_interaction(current_user_id, prod.product_id, "search")
                        engine.users[current_user_id].add_search(prefix)
                        print(GREEN + f"\nInteraction logged: User '{engine.users[current_user_id].username}' searched & viewed '{prod.name}'." + RESET)
                else:
                    print(RED + f"No products found starting with prefix '{prefix}'." + RESET)
            else:
                print(RED + "Empty search query." + RESET)
            press_any_key()

        elif choice == "4":
            print_header("INTERACTIVE USER ACTIONS")
            user = engine.users[current_user_id]
            print(BOLD + f"Current Cart: {user.cart}" + RESET)
            print(BOLD + f"Purchase History: {list(user.purchase_history)}" + RESET)
            print("-"*80)
            print("[A] Add Product to Cart")
            print("[R] Rate a Product")
            print("[P] Purchase Items in Cart (Checkout)")
            print("[C] Clear Cart")
            
            action = input(YELLOW + "\nSelect action (A/R/P/C): " + RESET).strip().upper()
            
            if action == "A":
                pid = input("Enter Product ID to add to cart: ").strip().upper()
                if pid in engine.products:
                    user.add_to_cart(pid)
                    engine.record_interaction(current_user_id, pid, "cart")
                    print(GREEN + f"Added {engine.products[pid].name} to cart." + RESET)
                else:
                    print(RED + "Invalid Product ID!" + RESET)
            
            elif action == "R":
                pid = input("Enter Product ID to rate: ").strip().upper()
                if pid in engine.products:
                    try:
                        rating = float(input("Enter rating (1.0 to 5.0): ").strip())
                        if 1.0 <= rating <= 5.0:
                            user.add_rating(pid, rating)
                            engine.products[pid].update_rating(rating)
                            engine.record_interaction(current_user_id, pid, f"rating_{rating}")
                            print(GREEN + f"Successfully rated {engine.products[pid].name} {rating}★!" + RESET)
                        else:
                            print(RED + "Rating must be between 1.0 and 5.0!" + RESET)
                    except ValueError:
                        print(RED + "Invalid rating value!" + RESET)
                else:
                    print(RED + "Invalid Product ID!" + RESET)
            
            elif action == "P":
                if not user.cart:
                    print(RED + "Your cart is empty!" + RESET)
                else:
                    purchased = user.purchase_cart()
                    for pid in purchased:
                        engine.record_interaction(current_user_id, pid, "purchase")
                    print(GREEN + f"Checkout complete! Purchased items: {purchased}" + RESET)
            
            elif action == "C":
                user.cart.clear()
                print(GREEN + "Cart cleared." + RESET)
                
            press_any_key()

        elif choice == "5":
            print_header("PERSONALIZED RECOMMENDATIONS (DSA POWERED)")
            print(f"Generating recommendations for: {BOLD}{engine.users[current_user_id].username}{RESET}\n")
            
            # Run Content-Based (Priority Queue / Min-Heap)
            content_rec = engine.recommend_content_based(current_user_id, limit=3)
            print(BOLD + BLUE + "1. Content-Based Recommendations (Jaccard Tag Sim + Heap)" + RESET)
            if not content_rec:
                print("   No content recommendations. Interactive history is empty.")
            for idx, (pid, score) in enumerate(content_rec, 1):
                prod = engine.products[pid]
                print(f"   [{idx}] {prod.name:<35} | Category: {prod.category:<12} | Sim Score: {score:.3f}")
            print()

            # Run Collaborative Filtering (Graph Traversal + Heap)
            collab_rec = engine.recommend_collaborative(current_user_id, limit=3)
            print(BOLD + GREEN + "2. Collaborative Filtering Recommendations (User Graph + Heap)" + RESET)
            if not collab_rec:
                print("   No collaborative recommendations. Need other users with shared items.")
            for idx, (pid, score) in enumerate(collab_rec, 1):
                prod = engine.products[pid]
                print(f"   [{idx}] {prod.name:<35} | Category: {prod.category:<12} | Graph Weight: {score:.3f}")
            print()

            # Run Hybrid Recommendations (Weight combination + Priority Queue)
            hybrid_rec = engine.recommend_hybrid(current_user_id, limit=5)
            print(BOLD + MAGENTA + "3. Hybrid Recommendation List (Production Mode - Top 5)" + RESET)
            if not hybrid_rec:
                print("   No recommendations available.")
            for idx, (pid, score) in enumerate(hybrid_rec, 1):
                prod = engine.products[pid]
                print(f"   {idx}. {BOLD}{prod.name:<38}{RESET} | ${prod.price:<6.2f} | {prod.average_rating}★ | Score: {score:.3f}")
            
            press_any_key()

        elif choice == "6":
            print_header("USER-PRODUCT INTERACTION GRAPH (COLLABORATIVE NODES)")
            print(BOLD + "Adjacency List Representation of User Nodes (Connections):" + RESET)
            for uid, connections in engine.user_nodes.items():
                print(f"  User {BOLD}{uid:<7}{RESET} ({engine.users[uid].username}) -> connections: ", end="")
                conn_strs = [f"Product {pid} (wt: {wt})" for pid, wt in connections.items()]
                print(", ".join(conn_strs) if conn_strs else "None")
                
            print("\n" + BOLD + "Adjacency List Representation of Product Nodes (Connections):" + RESET)
            for pid, connections in list(engine.product_nodes.items())[:6]: # limit display to first 6 products
                print(f"  Product {BOLD}{pid:<5}{RESET} ({engine.products[pid].name[:25]}) -> connected to users: ", end="")
                conn_strs = [f"{uid} (wt: {wt})" for uid, wt in connections.items()]
                print(", ".join(conn_strs) if conn_strs else "None")
            if len(engine.product_nodes) > 6:
                print("  ... and other products.")
                
            press_any_key()

        elif choice == "7":
            print_header("SIMULATION MODE & REPORT GENERATOR")
            user = engine.users[current_user_id]
            print(f"We will simulate a new user activity for {BOLD}{user.username}{RESET}.")
            print("1. Capture baseline recommendations (before activity).")
            print("2. Simulate browsing, searching, and adding to cart.")
            print("3. Capture post-activity recommendations.")
            print("4. Save evaluation report.")
            
            input(YELLOW + "\nPress Enter to start simulation..." + RESET)
            
            # 1. Before recommendations
            before_rec = engine.recommend_hybrid(current_user_id, limit=5)
            
            # 2. Simulate User Activity (e.g. searching 'coding' and adding CLRS Algorithm book to cart)
            print(BOLD + "\nSimulating User Activity..." + RESET)
            search_query = "algorithms"
            target_prod_id = "P401" # CLRS Algorithms Book
            
            # Execute simulation steps
            user.add_search(search_query)
            engine.record_interaction(current_user_id, target_prod_id, "search")
            print(f"  -> User searched for '{search_query}' and viewed '{engine.products[target_prod_id].name}'")
            
            # Add to cart
            user.add_to_cart(target_prod_id)
            engine.record_interaction(current_user_id, target_prod_id, "cart")
            print(f"  -> User added '{engine.products[target_prod_id].name}' to cart")
            
            # Rate a related product (e.g., Clean Code Book)
            rating_prod_id = "P402"
            rating_val = 5.0
            user.add_rating(rating_prod_id, rating_val)
            engine.products[rating_prod_id].update_rating(rating_val)
            engine.record_interaction(current_user_id, rating_prod_id, f"rating_{rating_val}")
            print(f"  -> User rated '{engine.products[rating_prod_id].name}' with {rating_val}★")
            
            # 3. After recommendations
            after_rec = engine.recommend_hybrid(current_user_id, limit=5)
            
            # 4. Generate report
            action_desc = f"Searched for '{search_query}', viewed and added '{engine.products[target_prod_id].name}' to cart, and rated '{engine.products[rating_prod_id].name}' as {rating_val}★."
            report_path = generate_recommendation_report(engine, current_user_id, before_rec, after_rec, action_desc)
            
            print(GREEN + BOLD + f"\nSimulation complete! Report saved at:" + RESET)
            print(CYAN + f"{report_path}" + RESET)
            
            # Show comparisons directly in terminal
            print(BOLD + "\nBefore Activity Top Rec:" + RESET, engine.products[before_rec[0][0]].name if before_rec else "None")
            print(BOLD + "After Activity Top Rec:" + RESET, engine.products[after_rec[0][0]].name if after_rec else "None")
            
            press_any_key()

        elif choice == "8":
            save_data(engine)
            print(GREEN + "\nData saved successfully. Thank you for using E-Commerce Recommendation Engine!" + RESET)
            sys.exit(0)
            
        else:
            print(RED + "Invalid choice! Please select between 1 and 8." + RESET)
            press_any_key()

if __name__ == "__main__":
    main()
