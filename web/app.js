/**
 * Core Application Logic: E-Commerce Product Recommendation Engine (DSA Frontend Port)
 * Implements: HashMaps, Bipartite Interaction Graph, Trie Autocomplete, Jaccard Similarity,
 *            MinHeap ranking, Hybrid recommendations, and dynamic UI rendering.
 */

// --- 1. CORE DSA DATA STRUCTURE IMPLEMENTATIONS ---

class TrieNode {
    constructor() {
        this.children = {}; // char -> TrieNode
        this.isEndOfWord = false;
        this.productIds = new Set(); // Stores product IDs matching this prefix
    }
}

class Trie {
    constructor() {
        this.root = new TrieNode();
    }

    insert(word, productId) {
        let node = this.root;
        for (let char of word.toLowerCase()) {
            if (!node.children[char]) {
                node.children[char] = new TrieNode();
            }
            node = node.children[char];
            node.productIds.add(productId);
        }
        node.isEndOfWord = true;
    }

    searchPrefix(prefix) {
        let node = this.root;
        for (let char of prefix.toLowerCase()) {
            if (!node.children[char]) {
                return new Set();
            }
            node = node.children[char];
        }
        return this._collectProductIds(node);
    }

    _collectProductIds(node) {
        let results = new Set(node.productIds);
        for (let childKey in node.children) {
            let childResults = this._collectProductIds(node.children[childKey]);
            childResults.forEach(id => results.add(id));
        }
        return results;
    }

    // Helper to traverse and print the Trie structure visually
    visualizeBranch(node = this.root, prefix = "", depth = 0) {
        let output = "";
        let indent = "│&nbsp;&nbsp;".repeat(depth);
        
        let keys = Object.keys(node.children).sort();
        for (let char of keys) {
            let child = node.children[char];
            let isEnd = child.isEndOfWord ? " <span class='trie-end'>(end)</span>" : "";
            let matchCount = child.productIds.size;
            output += `<div class="trie-node-line"><span class="muted">${indent}</span>├── <span class="trie-char">${char}</span>${isEnd} <span class="text-muted">(${matchCount} items)</span></div>`;
            output += this.visualizeBranch(child, prefix + char, depth + 1);
        }
        return output;
    }
}

// MinHeap / Priority Queue implementation for extracting Top-N suggestions
class MinHeap {
    constructor() {
        this.heap = [];
    }

    // Element structure: { score: float, id: string }
    push(element) {
        this.heap.push(element);
        this._bubbleUp(this.heap.length - 1);
    }

    pop() {
        if (this.heap.length === 0) return null;
        const top = this.heap[0];
        const bottom = this.heap.pop();
        if (this.heap.length > 0) {
            this.heap[0] = bottom;
            this._sinkDown(0);
        }
        return top;
    }

    size() {
        return this.heap.length;
    }

    _bubbleUp(index) {
        while (index > 0) {
            let parentIndex = Math.floor((index - 1) / 2);
            if (this.heap[index].score >= this.heap[parentIndex].score) break;
            this._swap(index, parentIndex);
            index = parentIndex;
        }
    }

    _sinkDown(index) {
        let length = this.heap.length;
        while (true) {
            let leftChildIndex = 2 * index + 1;
            let rightChildIndex = 2 * index + 2;
            let swapIndex = null;

            if (leftChildIndex < length) {
                if (this.heap[leftChildIndex].score < this.heap[index].score) {
                    swapIndex = leftChildIndex;
                }
            }

            if (rightChildIndex < length) {
                if (
                    (swapIndex === null && this.heap[rightChildIndex].score < this.heap[index].score) ||
                    (swapIndex !== null && this.heap[rightChildIndex].score < this.heap[leftChildIndex].score)
                ) {
                    swapIndex = rightChildIndex;
                }
            }

            if (swapIndex === null) break;
            this._swap(index, swapIndex);
            index = swapIndex;
        }
    }

    _swap(i, j) {
        let temp = this.heap[i];
        this.heap[i] = this.heap[j];
        this.heap[j] = temp;
    }
}

// --- 2. DOMAIN DATA MODELS ---

class Product {
    constructor(productId, name, category, price, tags, averageRating = 0.0, ratingsCount = 0) {
        this.productId = productId;
        this.name = name;
        this.category = category;
        this.price = parseFloat(price);
        this.tags = new Set(tags);
        this.averageRating = parseFloat(averageRating);
        this.ratingsCount = parseInt(ratingsCount);
    }

    updateRating(newRating) {
        let sum = this.averageRating * this.ratingsCount;
        this.ratingsCount += 1;
        this.averageRating = parseFloat(((sum + newRating) / this.ratingsCount).toFixed(2));
    }
}

class User {
    constructor(userId, username, password) {
        this.userId = userId;
        this.username = username;
        this.password = password || "password123";
        this.purchaseHistory = new Set();
        this.searchHistory = [];
        this.cart = []; // list of product IDs
        this.ratings = {}; // productID -> rating score
    }

    addToCart(productId) {
        if (!this.cart.includes(productId)) {
            this.cart.push(productId);
        }
    }

    removeFromCart(productId) {
        this.cart = this.cart.filter(id => id !== productId);
    }

    purchaseCart() {
        const items = [...this.cart];
        items.forEach(id => this.purchaseHistory.add(id));
        this.cart = [];
        return items;
    }

    addSearch(query) {
        this.searchHistory.push(query);
        if (this.searchHistory.length > 10) {
            this.searchHistory.shift();
        }
    }
}

// --- 3. RECOMMENDATION ENGINE LOGIC ---

class RecommendationEngine {
    constructor() {
        this.products = {};        // HashMap: productId -> Product object
        this.users = {};           // HashMap: userId -> User object
        this.categoryIndex = {};   // HashMap: category -> array of productIds
        this.searchTrie = new Trie();
        
        // Bipartite Graph Adjacency representation
        this.userNodes = {};       // userId -> { productId: weight }
        this.productNodes = {};    // productId -> { userId: weight }
    }

    addProduct(product) {
        this.products[product.productId] = product;
        
        // Category Index mapping
        if (!this.categoryIndex[product.category]) {
            this.categoryIndex[product.category] = [];
        }
        this.categoryIndex[product.category].push(product.productId);
        
        // Populate Trie Autocomplete indexes
        let words = product.name.split(/\s+/);
        words.forEach(word => {
            let cleanWord = word.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
            if (cleanWord) {
                this.searchTrie.insert(cleanWord, product.productId);
            }
        });
    }

    addUser(user) {
        this.users[user.userId] = user;
        this.userNodes[user.userId] = {};
        
        // Map existing interactions
        user.purchaseHistory.forEach(pid => this.recordInteraction(user.userId, pid, "purchase"));
        Object.keys(user.ratings).forEach(pid => this.recordInteraction(user.userId, pid, `rating_${user.ratings[pid]}`));
        user.cart.forEach(pid => this.recordInteraction(user.userId, pid, "cart"));
    }

    recordInteraction(userId, productId, type) {
        if (!this.users[userId] || !this.products[productId]) return;

        let weight = 1.0;
        if (type === "purchase") weight = 5.0;
        else if (type.startsWith("rating_")) weight = parseFloat(type.split("_")[1]);
        else if (type === "cart") weight = 3.0;
        else if (type === "search") weight = 1.5;

        if (!this.userNodes[userId]) this.userNodes[userId] = {};
        if (!this.productNodes[productId]) this.productNodes[productId] = {};

        let currentWeight = this.userNodes[userId][productId] || 0.0;
        let finalWeight = Math.max(currentWeight, weight);

        this.userNodes[userId][productId] = finalWeight;
        this.productNodes[productId][userId] = finalWeight;
    }

    // Similarity calculations
    calculateJaccardSimilarity(setA, setB) {
        if (setA.size === 0 || setB.size === 0) return 0.0;
        let intersection = new Set([...setA].filter(x => setB.has(x)));
        let union = new Set([...setA, ...setB]);
        return intersection.size / union.size;
    }

    calculateProductSimilarity(pid1, pid2) {
        const prod1 = this.products[pid1];
        const prod2 = this.products[pid2];
        if (!prod1 || !prod2) return 0.0;

        // 1. Tag Jaccard similarity
        const tagSim = this.calculateJaccardSimilarity(prod1.tags, prod2.tags);

        // 2. Category matching factor
        const catSim = prod1.category === prod2.category ? 1.0 : 0.0;

        // 3. Price similarity distance
        const priceDiff = Math.abs(prod1.price - prod2.price);
        const priceSim = 1.0 / (1.0 + 0.01 * priceDiff);

        return (tagSim * 0.5) + (catSim * 0.3) + (priceSim * 0.2);
    }

    calculateUserSimilarity(uid1, uid2) {
        const user1 = this.users[uid1];
        const user2 = this.users[uid2];
        if (!user1 || !user2) return 0.0;

        // 1. Purchase overlap Jaccard
        const purchaseSim = this.calculateJaccardSimilarity(user1.purchaseHistory, user2.purchaseHistory);

        // 2. Rating pattern similarity
        const commonPids = Object.keys(user1.ratings).filter(pid => pid in user2.ratings);
        let ratingSim = 0.0;
        if (commonPids.length > 0) {
            let diffSum = 0;
            commonPids.forEach(pid => {
                diffSum += Math.abs(user1.ratings[pid] - user2.ratings[pid]);
            });
            let avgDiff = diffSum / commonPids.length;
            ratingSim = 1.0 / (1.0 + avgDiff);
        }

        return (purchaseSim * 0.7) + (ratingSim * 0.3);
    }

    // Recommendation Algorithms
    recommendContentBased(userId, limit = 5) {
        const user = this.users[userId];
        if (!user) return [];

        const userInteracted = new Set([...user.purchaseHistory, ...user.cart]);
        if (userInteracted.size === 0) {
            return this.recommendPopular(userId, limit);
        }

        const candidateScores = {};
        userInteracted.forEach(interactedPid => {
            Object.keys(this.products).forEach(candidatePid => {
                if (user.purchaseHistory.has(candidatePid) || candidatePid === interactedPid) return;

                const sim = this.calculateProductSimilarity(interactedPid, candidatePid);
                if (sim > 0) {
                    candidateScores[candidatePid] = (candidateScores[candidatePid] || 0.0) + sim;
                }
            });
        });

        // Push candidate scores into a Heap
        const heap = new MinHeap();
        Object.keys(candidateScores).forEach(pid => {
            let avgScore = candidateScores[pid] / userInteracted.size;
            heap.push({ score: avgScore, id: pid });
        });

        // Extract Top N recommendations
        const results = [];
        while (heap.size() > 0 && results.length < limit) {
            results.push(heap.pop());
        }
        return results.reverse().map(item => [item.id, item.score]);
    }

    recommendCollaborative(userId, limit = 5) {
        const user = this.users[userId];
        if (!user) return [];

        // Find users similar to context user
        const similarities = [];
        Object.keys(this.users).forEach(otherUid => {
            if (otherUid === userId) return;
            const sim = this.calculateUserSimilarity(userId, otherUid);
            if (sim > 0) similarities.push({ id: otherUid, score: sim });
        });

        // Get Top 5 similar users
        similarities.sort((a, b) => b.score - a.score);
        const topUsers = similarities.slice(0, 5);

        if (topUsers.length === 0) return [];

        const candidateScores = {};
        topUsers.forEach(simUser => {
            const otherUserObj = this.users[simUser.id];
            otherUserObj.purchaseHistory.forEach(pid => {
                if (user.purchaseHistory.has(pid)) return;

                const prod = this.products[pid];
                const ratingFactor = prod.averageRating > 0 ? prod.averageRating : 3.0;
                const score = simUser.score * ratingFactor;

                candidateScores[pid] = (candidateScores[pid] || 0.0) + score;
            });
        });

        const heap = new MinHeap();
        Object.keys(candidateScores).forEach(pid => {
            heap.push({ score: candidateScores[pid], id: pid });
        });

        const results = [];
        while (heap.size() > 0 && results.length < limit) {
            results.push(heap.pop());
        }
        return results.reverse().map(item => [item.id, item.score]);
    }

    recommendPopular(userId, limit = 5) {
        const user = this.users[userId];
        const purchased = user ? user.purchaseHistory : new Set();

        const heap = new MinHeap();
        Object.keys(this.products).forEach(pid => {
            if (purchased.has(pid)) return;
            const prod = this.products[pid];
            const score = prod.averageRating * (1.0 + 0.1 * Math.min(prod.ratingsCount, 20));
            heap.push({ score: score, id: pid });
        });

        const results = [];
        while (heap.size() > 0 && results.length < limit) {
            results.push(heap.pop());
        }
        return results.reverse().map(item => [item.id, item.score]);
    }

    recommendHybrid(userId, limit = 5) {
        const user = this.users[userId];
        if (!user) return this.recommendPopular("", limit);

        const content = this.recommendContentBased(userId, limit * 2);
        const collab = this.recommendCollaborative(userId, limit * 2);
        const popular = this.recommendPopular(userId, limit * 2);

        const hybridScores = {};

        // Merge Content Scores (45%)
        if (content.length > 0) {
            const maxVal = Math.max(...content.map(x => x[1])) || 1.0;
            content.forEach(([pid, score]) => {
                hybridScores[pid] = (hybridScores[pid] || 0.0) + ((score / maxVal) * 0.45);
            });
        }

        // Merge Collaborative Scores (45%)
        if (collab.length > 0) {
            const maxVal = Math.max(...collab.map(x => x[1])) || 1.0;
            collab.forEach(([pid, score]) => {
                hybridScores[pid] = (hybridScores[pid] || 0.0) + ((score / maxVal) * 0.45);
            });
        }

        // Merge Popularity Scores (10%)
        if (popular.length > 0) {
            const maxVal = Math.max(...popular.map(x => x[1])) || 1.0;
            popular.forEach(([pid, score]) => {
                hybridScores[pid] = (hybridScores[pid] || 0.0) + ((score / maxVal) * 0.10);
            });
        }

        // Filter purchased items
        Object.keys(hybridScores).forEach(pid => {
            if (user.purchaseHistory.has(pid)) {
                delete hybridScores[pid];
            }
        });

        // Find Top N using a Heap
        const heap = new MinHeap();
        Object.keys(hybridScores).forEach(pid => {
            heap.push({ score: hybridScores[pid], id: pid });
        });

        const results = [];
        while (heap.size() > 0 && results.length < limit) {
            results.push(heap.pop());
        }
        return results.reverse().map(item => [item.id, item.score]);
    }
}

// --- 4. APP STATE CONTROLLER & UI BINDINGS ---

const engine = new RecommendationEngine();
let activeUserId = "U1001";
let selectedCategory = "all";
let beforeSimRecs = [];
let afterSimRecs = [];

const seedProducts = [
    {productId: "P101", name: "Wireless Noise Cancelling Headphones", category: "Electronics", price: 199.99, tags: ["wireless", "audio", "bluetooth", "noise-cancelling"], averageRating: 4.7, ratingsCount: 120},
    {productId: "P102", name: "Mechanical Gaming Keyboard", category: "Electronics", price: 89.99, tags: ["keyboard", "gaming", "mechanical", "wired", "rgb"], averageRating: 4.5, ratingsCount: 85},
    {productId: "P103", name: "Ergonomic Wireless Mouse", category: "Electronics", price: 49.99, tags: ["mouse", "wireless", "ergonomic", "bluetooth"], averageRating: 4.3, ratingsCount: 64},
    {productId: "P104", name: "4K Ultra HD Smart Monitor", category: "Electronics", price: 349.99, tags: ["monitor", "display", "4k", "gaming", "hdmi"], averageRating: 4.6, ratingsCount: 45},
    {productId: "P105", name: "Portable Power Bank 20000mAh", category: "Electronics", price: 29.99, tags: ["power-bank", "portable", "charger", "usb-c"], averageRating: 4.2, ratingsCount: 210},
    {productId: "P201", name: "Non-Slip Yoga Mat", category: "Fitness", price: 24.99, tags: ["yoga", "exercise", "non-slip", "mat", "home-gym"], averageRating: 4.8, ratingsCount: 150},
    {productId: "P202", name: "Adjustable Dumbbells Set (20kg)", category: "Fitness", price: 119.99, tags: ["dumbbells", "weights", "strength", "adjustable", "home-gym"], averageRating: 4.6, ratingsCount: 92},
    {productId: "P203", name: "Smart Fitness Tracker Watch", category: "Fitness", price: 79.99, tags: ["fitness-tracker", "watch", "smart", "heart-rate", "bluetooth"], averageRating: 4.4, ratingsCount: 180},
    {productId: "P204", name: "Insulated Stainless Steel Water Bottle", category: "Fitness", price: 19.99, tags: ["water-bottle", "insulated", "gym", "steel"], averageRating: 4.7, ratingsCount: 320},
    {productId: "P301", name: "Instant Pot 7-in-1 Multi-Cooker", category: "Home & Kitchen", price: 89.99, tags: ["cooker", "kitchen", "multi-cooker", "appliance", "instant-pot"], averageRating: 4.8, ratingsCount: 450},
    {productId: "P302", name: "Electric Gooseneck Drip Kettle", category: "Home & Kitchen", price: 59.99, tags: ["kettle", "coffee", "tea", "kitchen", "electric"], averageRating: 4.5, ratingsCount: 115},
    {productId: "P303", name: "Automatic Espresso Machine", category: "Home & Kitchen", price: 499.99, tags: ["espresso", "coffee", "machine", "kitchen", "automatic"], averageRating: 4.7, ratingsCount: 55},
    {productId: "P304", name: "Air Fryer XL 5.8 Quart", category: "Home & Kitchen", price: 99.99, tags: ["air-fryer", "fryer", "kitchen", "appliance", "healthy"], averageRating: 4.6, ratingsCount: 280},
    {productId: "P401", name: "Introduction to Algorithms (CLRS)", category: "Books", price: 85.00, tags: ["algorithms", "dsa", "textbook", "education", "coding"], averageRating: 4.9, ratingsCount: 98},
    {productId: "P402", name: "Clean Code", category: "Books", price: 37.99, tags: ["clean-code", "programming", "software", "development", "best-practices"], averageRating: 4.8, ratingsCount: 142},
    {productId: "P403", name: "Designing Data-Intensive Applications", category: "Books", price: 45.00, tags: ["system-design", "architecture", "data", "software", "advanced"], averageRating: 4.9, ratingsCount: 75},
    {productId: "P404", name: "Atomic Habits", category: "Books", price: 16.99, tags: ["self-help", "habits", "productivity", "psychology", "best-seller"], averageRating: 4.8, ratingsCount: 850}
];

const seedUsers = [
    {userId: "U1001", username: "alex_techie", purchaseHistory: ["P101", "P103"], searchHistory: ["headphones", "mouse", "wireless", "dsa"], cart: ["P102"], ratings: {"P101": 5, "P103": 4}},
    {userId: "U1002", username: "fitness_freak", purchaseHistory: ["P201", "P204"], searchHistory: ["yoga mat", "water bottle", "gym weights"], cart: ["P203"], ratings: {"P201": 5, "P204": 4.5}},
    {userId: "U1003", username: "chef_sophie", purchaseHistory: ["P301", "P304"], searchHistory: ["cooker", "air fryer", "espresso machine"], cart: [], ratings: {"P301": 4.8, "P304": 4.6}},
    {userId: "U1004", username: "dsa_student", purchaseHistory: ["P401", "P402"], searchHistory: ["algorithms", "clean code", "system design", "keyboard"], cart: ["P403", "P102"], ratings: {"P401": 5, "P402": 4.8}},
    {userId: "U1005", username: "casual_shopper", purchaseHistory: [], searchHistory: ["kettle", "power bank"], cart: [], ratings: {}}
];

function initEngineData() {
    seedProducts.forEach(p => {
        engine.addProduct(new Product(p.productId, p.name, p.category, p.price, p.tags, p.averageRating, p.ratingsCount));
    });
    seedUsers.forEach(u => {
        const userObj = new User(u.userId, u.username, "password123");
        u.purchaseHistory.forEach(pid => userObj.purchaseHistory.add(pid));
        userObj.searchHistory = [...u.searchHistory];
        userObj.cart = [...u.cart];
        userObj.ratings = {...u.ratings};
        engine.addUser(userObj);
    });
}

// Render active user statistics
function updateSidebarUserStats() {
    const user = engine.users[activeUserId];
    if (!user) return;

    // Side avatar & Info
    document.getElementById("suc-avatar").innerText = user.username.charAt(0).toUpperCase();
    document.getElementById("suc-name").innerText = user.username;
    document.getElementById("suc-id").innerText = user.userId;

    // Stats
    document.getElementById("suc-purchases").innerText = user.purchaseHistory.size;
    document.getElementById("suc-cart").innerText = user.cart.length;
    document.getElementById("suc-ratings").innerText = Object.keys(user.ratings).length;

    // Cart icon dot
    document.getElementById("cart-dot").innerText = user.cart.length;
}

// Toast popup notification
function showToast(message) {
    const toast = document.getElementById("toast");
    document.getElementById("toast-msg").innerText = message;
    toast.classList.add("show");
    setTimeout(() => {
        toast.classList.remove("show");
    }, 2800);
}

// Render product catalog grid
function renderCatalog() {
    const grid = document.getElementById("product-grid");
    grid.innerHTML = "";
    const user = engine.users[activeUserId];

    const filtered = Object.values(engine.products).filter(p => {
        return selectedCategory === "all" || p.category.toLowerCase() === selectedCategory.toLowerCase();
    });

    filtered.forEach(p => {
        const hasBought = user.purchaseHistory.has(p.productId);
        const inCart = user.cart.includes(p.productId);
        const userRating = user.ratings[p.productId] || 0;

        let starsHtml = "";
        for (let i = 1; i <= 5; i++) {
            let active = i <= userRating ? "active" : "";
            starsHtml += `<button class="star-btn ${active}" onclick="handleRateItem('${p.productId}', ${i})"><i class="fa-solid fa-star"></i></button>`;
        }

        const tagsHtml = Array.from(p.tags).map(t => `<span class="prod-card-tag">${t}</span>`).join("");

        const card = document.createElement("div");
        card.className = "prod-card";
        card.innerHTML = `
            <div class="prod-card-top">
                <span class="prod-card-cat">${p.category}</span>
                <h3 class="prod-card-title">${p.name}</h3>
                <div class="prod-card-rating">
                    <i class="fa-solid fa-star"></i>
                    <strong>${p.averageRating.toFixed(1)}</strong>
                    <span>(${p.ratingsCount} reviews)</span>
                </div>
                <div class="prod-card-tags">${tagsHtml}</div>
            </div>
            <div class="prod-card-bottom">
                <div class="price-row">
                    <span class="price-val">$${p.price.toFixed(2)}</span>
                </div>
                <div class="rate-row">
                    <span>Your rating:</span>
                    <div class="stars-selector">${starsHtml}</div>
                </div>
                <button class="prod-card-btn" ${hasBought ? "disabled" : ""} onclick="handleAddToCart('${p.productId}')">
                    <i class="fa-solid ${inCart ? 'fa-circle-check' : 'fa-cart-plus'}"></i>
                    ${hasBought ? 'Purchased' : (inCart ? 'In Cart' : 'Add to Cart')}
                </button>
            </div>
        `;
        grid.appendChild(card);
    });
}

// Category filter chip builder
function initFilters() {
    const container = document.getElementById("cat-filters");
    container.innerHTML = `<button class="filter-chip active" data-category="all">All Items</button>`;
    
    Object.keys(engine.categoryIndex).forEach(cat => {
        const chip = document.createElement("button");
        chip.className = "filter-chip";
        chip.setAttribute("data-category", cat);
        chip.innerText = cat;
        container.appendChild(chip);
    });

    container.querySelectorAll(".filter-chip").forEach(chip => {
        chip.addEventListener("click", () => {
            container.querySelectorAll(".filter-chip").forEach(c => c.classList.remove("active"));
            chip.classList.add("active");
            selectedCategory = chip.getAttribute("data-category");
            renderCatalog();
        });
    });
}

// Action helpers
window.handleRateItem = function(productId, rating) {
    const user = engine.users[activeUserId];
    user.ratings[productId] = rating;

    const prod = engine.products[productId];
    prod.updateRating(rating);

    engine.recordInteraction(activeUserId, productId, `rating_${rating}`);

    showToast(`Rated "${prod.name}" ${rating} stars!`);
    renderCatalog();
    renderRecommendations();
    renderGraphView();
    updateSidebarUserStats();
};

window.handleAddToCart = function(productId) {
    const user = engine.users[activeUserId];
    const prod = engine.products[productId];

    if (user.cart.includes(productId)) {
        user.removeFromCart(productId);
        showToast(`Removed "${prod.name}" from cart`);
    } else {
        user.addToCart(productId);
        engine.recordInteraction(activeUserId, productId, "cart");
        showToast(`Added "${prod.name}" to cart`);
    }

    renderCatalog();
    renderRecommendations();
    renderGraphView();
    updateSidebarUserStats();
};

// Recommendations renderer
function renderRecommendations() {
    // 1. Content recommendations
    const content = engine.recommendContentBased(activeUserId, 5);
    const cList = document.getElementById("rec-content");
    renderRecommendationList(content, cList);

    // 2. Collaborative recommendations
    const collab = engine.recommendCollaborative(activeUserId, 5);
    const colList = document.getElementById("rec-collab");
    renderRecommendationList(collab, colList);

    // 3. Hybrid recommendations
    const hybrid = engine.recommendHybrid(activeUserId, 5);
    const hyList = document.getElementById("rec-hybrid");
    renderRecommendationList(hybrid, hyList);
}

function renderRecommendationList(recs, container) {
    container.innerHTML = "";
    if (recs.length === 0) {
        container.innerHTML = `<div class="muted" style="text-align:center; padding: 2rem 0;">No history logged. Cart or rate items to generate metrics!</div>`;
        return;
    }

    recs.forEach(([pid, score]) => {
        const p = engine.products[pid];
        const item = document.createElement("div");
        item.className = "rec-item";
        item.innerHTML = `
            <div class="rec-item-info">
                <h4>${p.name}</h4>
                <div class="rec-item-meta">
                    <span style="color:var(--accent-green); font-weight:700;">$${p.price.toFixed(2)}</span>
                    <span>•</span>
                    <span>${p.category}</span>
                </div>
            </div>
            <span class="rec-score">${score.toFixed(3)}</span>
        `;
        container.appendChild(item);
    });
}

// User Bipartite graph viewer
function renderGraphView() {
    const uList = document.getElementById("graph-users");
    uList.innerHTML = "";

    Object.keys(engine.userNodes).forEach(uid => {
        const u = engine.users[uid];
        const edges = engine.userNodes[uid];
        let pillsHtml = "";

        Object.keys(edges).forEach(pid => {
            pillsHtml += `<span class="edge-pill"><i class="fa-solid fa-link"></i> ${pid} <span>(wt: ${edges[pid].toFixed(1)})</span></span>`;
        });

        const box = document.createElement("div");
        box.className = "graph-node-box";
        box.innerHTML = `
            <div class="gnb-header">
                <span><i class="fa-solid fa-circle-user" style="color:var(--primary)"></i> ${u.username} (${uid})</span>
                <span class="muted">${Object.keys(edges).length} edges</span>
            </div>
            <div class="gnb-edges">${pillsHtml || '<span class="muted">No interactions logged</span>'}</div>
        `;
        uList.appendChild(box);
    });

    const pList = document.getElementById("graph-products");
    pList.innerHTML = "";

    // Show top 8 products with connections
    const topPids = Object.keys(engine.productNodes).slice(0, 10);
    topPids.forEach(pid => {
        const p = engine.products[pid];
        const edges = engine.productNodes[pid];
        let pillsHtml = "";

        Object.keys(edges).forEach(uid => {
            pillsHtml += `<span class="edge-pill" style="color: var(--accent-cyan);"><i class="fa-solid fa-link"></i> ${uid} <span>(wt: ${edges[uid].toFixed(1)})</span></span>`;
        });

        const box = document.createElement("div");
        box.className = "graph-node-box";
        box.innerHTML = `
            <div class="gnb-header">
                <span><i class="fa-solid fa-box" style="color:var(--accent-cyan)"></i> ${p.name} (${pid})</span>
                <span class="muted">${Object.keys(edges).length} edges</span>
            </div>
            <div class="gnb-edges">${pillsHtml || '<span class="muted">No connections</span>'}</div>
        `;
        pList.appendChild(box);
    });
}

// Autocomplete prefix search (Trie)
const searchInput = document.getElementById("search-input");
const autocompleteBox = document.getElementById("autocomplete-box");

searchInput.addEventListener("input", () => {
    const val = searchInput.value.trim();
    if (!val) {
        autocompleteBox.style.display = "none";
        return;
    }

    const matchedIds = engine.searchTrie.searchPrefix(val);
    autocompleteBox.innerHTML = "";

    if (matchedIds.size === 0) {
        autocompleteBox.innerHTML = `<div class="ac-item muted">No prefix matches found.</div>`;
    } else {
        const sortedProds = Array.from(matchedIds).map(pid => engine.products[pid])
            .sort((a, b) => b.averageRating - a.averageRating)
            .slice(0, 5);

        sortedProds.forEach(p => {
            const item = document.createElement("div");
            item.className = "ac-item";
            item.innerHTML = `
                <span class="ac-title">${p.name}</span>
                <span class="ac-cat">${p.category}</span>
            `;
            item.addEventListener("click", () => {
                searchInput.value = p.name;
                autocompleteBox.style.display = "none";
                
                // Record view interaction
                engine.recordInteraction(activeUserId, p.productId, "search");
                engine.users[activeUserId].addSearch(val);
                
                renderRecommendations();
                renderGraphView();
                updateSidebarUserStats();
                showToast(`Viewed: ${p.name}`);
            });
            autocompleteBox.appendChild(item);
        });
    }
    autocompleteBox.style.display = "block";
});

// Close autocomplete popup when clicking elsewhere
document.addEventListener("click", (e) => {
    if (!searchInput.contains(e.target) && !autocompleteBox.contains(e.target)) {
        autocompleteBox.style.display = "none";
    }
});

// Trie Path Traversal Visualizer Tab
const trieQuery = document.getElementById("trie-query");
const trieTraceBtn = document.getElementById("trie-trace-btn");
const triePathBox = document.getElementById("trie-path");
const trieResultsBox = document.getElementById("trie-results");

trieTraceBtn.addEventListener("click", () => {
    const val = trieQuery.value.trim();
    if (!val) {
        triePathBox.innerHTML = engine.searchTrie.visualizeBranch();
        trieResultsBox.innerHTML = `<div class="muted">Enter a search keyword to trace.</div>`;
        return;
    }

    // Traversal trace
    let node = engine.searchTrie.root;
    let traceHtml = `<div class="trie-node-line"><strong>Trie Root Node</strong></div>`;
    let indent = "&nbsp;&nbsp;";
    let found = true;

    for (let char of val.toLowerCase()) {
        if (node.children[char]) {
            node = node.children[char];
            let endWordMarker = node.isEndOfWord ? " <span class='trie-end'>(word end)</span>" : "";
            traceHtml += `<div class="trie-node-line">${indent}└── character: <span class="trie-char">${char}</span>${endWordMarker} [matching items: ${node.productIds.size}]</div>`;
            indent += "&nbsp;&nbsp;";
        } else {
            traceHtml += `<div class="trie-node-line" style="color:var(--accent-red);">${indent}└── character: "${char}" <span class="trie-end">(Branch break: not found)</span></div>`;
            found = false;
            break;
        }
    }

    triePathBox.innerHTML = traceHtml;

    // Show matches list
    trieResultsBox.innerHTML = "";
    if (found) {
        const matches = engine.searchTrie.searchPrefix(val);
        if (matches.size === 0) {
            trieResultsBox.innerHTML = `<div class="muted">No matches indexed.</div>`;
        } else {
            matches.forEach(pid => {
                const p = engine.products[pid];
                const item = document.createElement("div");
                item.className = "rec-item";
                item.innerHTML = `
                    <div class="rec-item-info">
                        <h4>${p.name}</h4>
                        <div class="rec-item-meta">
                            <span>ID: ${p.productId}</span>
                            <span>•</span>
                            <span>${p.category}</span>
                        </div>
                    </div>
                `;
                trieResultsBox.appendChild(item);
            });
        }
    } else {
        trieResultsBox.innerHTML = `<div class="muted">Branch path is invalid.</div>`;
    }
});

// Simulation Lab tab logic
const simRunBtn = document.getElementById("sim-run");
const simResetBtn = document.getElementById("sim-reset");
const simDownloadBtn = document.getElementById("sim-download");
const simBefore = document.getElementById("sim-before");
const simAfter = document.getElementById("sim-after");

function renderSimList(recs, container) {
    container.innerHTML = "";
    if (recs.length === 0) {
        container.innerHTML = `<div class="muted">No recommendations generated.</div>`;
        return;
    }
    recs.forEach(([pid, score]) => {
        const p = engine.products[pid];
        const card = document.createElement("div");
        card.className = "rec-item";
        card.innerHTML = `
            <div class="rec-item-info">
                <h4>${p.name}</h4>
                <div class="rec-item-meta">
                    <span>${p.category}</span>
                    <span>•</span>
                    <span>$${p.price}</span>
                </div>
            </div>
            <span class="rec-score">${score.toFixed(3)}</span>
        `;
        container.appendChild(card);
    });
}

simRunBtn.addEventListener("click", () => {
    // Step 1: Capture current recommendations
    beforeSimRecs = engine.recommendHybrid(activeUserId, 5);
    renderSimList(beforeSimRecs, simBefore);
    document.getElementById("s1").classList.add("completed");

    simRunBtn.disabled = true;

    // Step 2: Simulating interaction activity
    setTimeout(() => {
        const user = engine.users[activeUserId];
        const query = "algorithms";
        const book1 = "P401"; // CLRS book
        const book2 = "P402"; // Clean Code

        user.addSearch(query);
        engine.recordInteraction(activeUserId, book1, "search");

        user.addToCart(book1);
        engine.recordInteraction(activeUserId, book1, "cart");

        user.ratings[book2] = 5.0;
        engine.products[book2].updateRating(5.0);
        engine.recordInteraction(activeUserId, book2, "rating_5");

        document.getElementById("s2").classList.add("completed");
        showToast("Simulated activities: searched algorithms, added CLRS, rated Clean Code 5★!");

        // Step 3: Recalculate
        setTimeout(() => {
            document.getElementById("s3").classList.add("completed");

            // Step 4: Show differences
            setTimeout(() => {
                afterSimRecs = engine.recommendHybrid(activeUserId, 5);
                renderSimList(afterSimRecs, simAfter);
                document.getElementById("s4").classList.add("completed");

                simResetBtn.disabled = false;
                simDownloadBtn.disabled = false;

                // Sync main dashboard updates
                renderCatalog();
                renderRecommendations();
                renderGraphView();
                updateSidebarUserStats();
                showToast("Simulation calculations finished!");
            }, 800);
        }, 800);
    }, 800);
});

simResetBtn.addEventListener("click", () => {
    // Reload original seed data
    engine.users = {};
    engine.userNodes = {};
    engine.productNodes = {};

    seedProducts.forEach(p => {
        const prod = engine.products[p.productId];
        if (prod) {
            prod.averageRating = p.averageRating;
            prod.ratingsCount = p.ratingsCount;
        }
    });

    seedUsers.forEach(u => {
        const userObj = new User(u.userId, u.username, "password123");
        u.purchaseHistory.forEach(pid => userObj.purchaseHistory.add(pid));
        userObj.searchHistory = [...u.searchHistory];
        userObj.cart = [...u.cart];
        userObj.ratings = {...u.ratings};
        engine.addUser(userObj);
    });

    simBefore.innerHTML = `<span class="muted">Run simulation first.</span>`;
    simAfter.innerHTML = `<span class="muted">Awaiting simulation…</span>`;

    document.querySelectorAll(".sstep").forEach(step => step.classList.remove("completed"));
    simRunBtn.disabled = false;
    simResetBtn.disabled = true;
    simDownloadBtn.disabled = true;

    renderCatalog();
    renderRecommendations();
    renderGraphView();
    updateSidebarUserStats();
    showToast("Simulation sandbox reset successfully.");
});

simDownloadBtn.addEventListener("click", () => {
    const user = engine.users[activeUserId];
    let txt = "=========================================================\n";
    txt += " RECOMMENDATION SIMULATION LAB DELTA REPORT \n";
    txt += "=========================================================\n\n";
    txt += `User Context: ${user.username} (${user.userId})\n`;
    txt += `Interactions Logged before: purchases: ${user.purchaseHistory.size}\n\n`;

    txt += "RECOMMENDATIONS BEFORE SIMULATED ACTIVITY:\n";
    beforeSimRecs.forEach(([pid, score], idx) => {
        const p = engine.products[pid];
        txt += ` ${idx + 1}. [${pid}] ${p.name} - Score: ${score.toFixed(4)} ($${p.price})\n`;
    });

    txt += "\nSIMULATED ACTION: searched 'algorithms', added P401 (CLRS) to cart, rated P402 (Clean Code) 5.0★\n\n";

    txt += "RECOMMENDATIONS AFTER SIMULATED ACTIVITY:\n";
    afterSimRecs.forEach(([pid, score], idx) => {
        const p = engine.products[pid];
        txt += ` ${idx + 1}. [${pid}] ${p.name} - Score: ${score.toFixed(4)} ($${p.price})\n`;
    });

    txt += "\n=========================================================\n";
    txt += "Report generated dynamically from E-Commerce RecEngine Sandbox.\n";
    txt += "=========================================================\n";

    const blob = new Blob([txt], { type: "text/plain;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `simulation_lab_report_${user.userId}.txt`;
    link.click();
});

// Cart Drawer overlay panel functionality
const cartBtn = document.getElementById("cart-btn");
const cartClose = document.getElementById("cart-close");
const cartOverlay = document.getElementById("cart-overlay");
const cartDrawer = document.getElementById("cart-drawer");
const cartItemsList = document.getElementById("cart-items-list");
const cartTotalLabel = document.getElementById("cart-total");
const checkoutBtn = document.getElementById("checkout-btn");

function toggleCart(isOpen) {
    if (isOpen) {
        renderCartItems();
        cartOverlay.classList.add("open");
        cartDrawer.classList.add("open");
    } else {
        cartOverlay.classList.remove("open");
        cartDrawer.classList.remove("open");
    }
}

cartBtn.addEventListener("click", () => toggleCart(true));
cartClose.addEventListener("click", () => toggleCart(false));
cartOverlay.addEventListener("click", () => toggleCart(false));

function renderCartItems() {
    const user = engine.users[activeUserId];
    cartItemsList.innerHTML = "";
    
    let total = 0.0;
    
    if (user.cart.length === 0) {
        cartItemsList.innerHTML = `<div class="muted" style="text-align:center; padding: 4rem 0;">Your shopping cart is empty.</div>`;
    } else {
        user.cart.forEach(pid => {
            const p = engine.products[pid];
            total += p.price;

            const card = document.createElement("div");
            card.className = "cart-item-card";
            card.innerHTML = `
                <div>
                    <h4 class="cic-title">${p.name}</h4>
                    <div class="cic-price">$${p.price.toFixed(2)}</div>
                </div>
                <button class="cart-item-remove" onclick="handleAddToCart('${pid}')">
                    <i class="fa-solid fa-trash-can"></i>
                </button>
            `;
            cartItemsList.appendChild(card);
        });
    }

    cartTotalLabel.innerText = `$${total.toFixed(2)}`;
}

checkoutBtn.addEventListener("click", () => {
    const user = engine.users[activeUserId];
    if (user.cart.length === 0) {
        showToast("Add items to your cart first!");
        return;
    }

    const itemsPurchased = user.purchaseCart();
    itemsPurchased.forEach(pid => {
        engine.recordInteraction(activeUserId, pid, "purchase");
    });

    toggleCart(false);
    showToast("Successfully checked out! Items moved to purchase history.");

    renderCatalog();
    renderRecommendations();
    renderGraphView();
    updateSidebarUserStats();
});

// Profile management & Selectors syncing
function populateProfileSelectors() {
    // Populate Sidebar Profile Switcher dropdown
    const dropdown = document.getElementById("profile-switcher");
    if (dropdown) {
        dropdown.innerHTML = "";
        Object.keys(engine.users).forEach(uid => {
            const u = engine.users[uid];
            const opt = document.createElement("option");
            opt.value = uid;
            opt.innerText = `${u.username} (${uid})`;
            dropdown.appendChild(opt);
        });
        dropdown.value = activeUserId;
    }
}

// Switch profile dropdown sidebar action
document.getElementById("profile-switcher").addEventListener("change", (e) => {
    activeUserId = e.target.value;
    updateSidebarUserStats();
    renderCatalog();
    renderRecommendations();
    renderGraphView();
    populateProfileSelectors();
    showToast(`Switched user context to ${engine.users[activeUserId].username}`);
});

// Authentication handlers
function initAuth() {
    const ltabExisting = document.getElementById("ltab-existing");
    const ltabNew = document.getElementById("ltab-new");
    const panelExisting = document.getElementById("panel-existing");
    const panelNew = document.getElementById("panel-new");

    ltabExisting.addEventListener("click", () => {
        ltabExisting.classList.add("active");
        ltabNew.classList.remove("active");
        panelExisting.classList.add("active");
        panelNew.classList.remove("active");
    });

    ltabNew.addEventListener("click", () => {
        ltabNew.classList.add("active");
        ltabExisting.classList.remove("active");
        panelNew.classList.add("active");
        panelExisting.classList.remove("active");
    });

    // Sign in trigger
    document.getElementById("btn-login").addEventListener("click", () => {
        const usernameInput = document.getElementById("login-username");
        const passwordInput = document.getElementById("login-password");
        
        const usernameVal = usernameInput.value.trim().toLowerCase();
        const passwordVal = passwordInput.value;

        if (!usernameVal || !passwordVal) {
            showToast("Enter both username and password!");
            return;
        }

        // Search engine users for match (case-insensitive username)
        const matchedUser = Object.values(engine.users).find(u => u.username.toLowerCase() === usernameVal);

        if (!matchedUser) {
            showToast("User not found!");
            return;
        }

        if (matchedUser.password !== passwordVal) {
            showToast("Incorrect password!");
            return;
        }

        // Authenticated successfully!
        activeUserId = matchedUser.userId;
        
        // Clear credential inputs
        usernameInput.value = "";
        passwordInput.value = "";

        const overlay = document.getElementById("login-overlay");
        const app = document.getElementById("app");
        
        overlay.classList.add("hidden");
        app.classList.remove("hidden");

        updateSidebarUserStats();
        renderCatalog();
        renderRecommendations();
        renderGraphView();
        populateProfileSelectors();
        
        // Load default trie branch view
        triePathBox.innerHTML = engine.searchTrie.visualizeBranch();

        showToast(`Logged in as ${matchedUser.username}`);
    });

    // Sign up / Create profile trigger
    document.getElementById("btn-signup").addEventListener("click", () => {
        const nameInput = document.getElementById("signup-name");
        const passwordInput = document.getElementById("signup-password");

        const nameVal = nameInput.value.trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
        const passwordVal = passwordInput.value;

        if (!nameVal) {
            showToast("Enter a valid username (letters/numbers/underscores only)");
            return;
        }

        if (!passwordVal || passwordVal.length < 4) {
            showToast("Password must be at least 4 characters long");
            return;
        }

        // Check if username taken
        const isTaken = Object.values(engine.users).some(u => u.username.toLowerCase() === nameVal);
        if (isTaken) {
            showToast("Username already exists!");
            return;
        }

        // Generate user ID
        const nextId = "U10" + (10 + Object.keys(engine.users).length + 1);
        const newUserObj = new User(nextId, nameVal, passwordVal);
        engine.addUser(newUserObj);

        activeUserId = nextId;
        nameInput.value = "";
        passwordInput.value = "";

        populateProfileSelectors();

        // Switch to Existing User tab
        ltabExisting.click();

        // Enter dashboard
        const overlay = document.getElementById("login-overlay");
        const app = document.getElementById("app");
        overlay.classList.add("hidden");
        app.classList.remove("hidden");

        updateSidebarUserStats();
        renderCatalog();
        renderRecommendations();
        renderGraphView();
        
        triePathBox.innerHTML = engine.searchTrie.visualizeBranch();

        showToast(`Profile created! Welcome ${nameVal}`);
    });

    // Logout trigger
    document.getElementById("btn-logout").addEventListener("click", () => {
        const overlay = document.getElementById("login-overlay");
        const app = document.getElementById("app");
        
        overlay.classList.remove("hidden");
        app.classList.add("hidden");
        
        populateProfileSelectors();
        showToast("Signed out");
    });
}

// Sidebar Tab view toggler
function initTabNavigation() {
    const navItems = document.querySelectorAll(".nav-item");
    const tabs = document.querySelectorAll(".tab");

    navItems.forEach(item => {
        item.addEventListener("click", () => {
            navItems.forEach(i => i.classList.remove("active"));
            tabs.forEach(t => t.classList.remove("active"));

            item.classList.add("active");
            const target = item.getAttribute("data-tab");
            document.getElementById(target).classList.add("active");

            // Custom refresh actions on tab visits
            if (target === "tab-graph") {
                renderGraphView();
            } else if (target === "tab-trie") {
                triePathBox.innerHTML = engine.searchTrie.visualizeBranch();
            }
        });
    });

    // Theme toggler
    const themeBtn = document.getElementById("theme-btn");
    themeBtn.addEventListener("click", () => {
        document.body.classList.toggle("light-theme");
        const isLight = document.body.classList.contains("light-theme");
        themeBtn.innerHTML = isLight ? `<i class="fa-solid fa-sun"></i>` : `<i class="fa-solid fa-moon"></i>`;
    });
}

// App lifecycle loader
function initApp() {
    initEngineData();
    populateProfileSelectors();
    initFilters();
    initAuth();
    initTabNavigation();
}

window.addEventListener("DOMContentLoaded", initApp);
