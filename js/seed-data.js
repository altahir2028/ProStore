/* Demo catalog and accounts used to create the first local database in the browser. */
const SEED = {
 "users": [
  {
   "name": "Admin",
   "email": "admin@example.com",
   "password": "Admin1234",
   "role": "admin"
  },
  {
   "name": "Demo User",
   "email": "user@example.com",
   "password": "User1234",
   "role": "user"
  }
 ],
 "categories": [
  {
   "name": "Electronics",
   "image": "https://picsum.photos/seed/cat-Electronics/400/300"
  },
  {
   "name": "Computers",
   "image": "https://picsum.photos/seed/cat-Computers/400/300"
  },
  {
   "name": "Home & Kitchen",
   "image": "https://picsum.photos/seed/cat-Home%20%26%20Kitchen/400/300"
  },
  {
   "name": "Fashion",
   "image": "https://picsum.photos/seed/cat-Fashion/400/300"
  },
  {
   "name": "Books",
   "image": "https://picsum.photos/seed/cat-Books/400/300"
  },
  {
   "name": "Sports & Outdoors",
   "image": "https://picsum.photos/seed/cat-Sports%20%26%20Outdoors/400/300"
  }
 ],
 "products": [
  {
   "name": "Wireless Noise-Cancelling Headphones",
   "brand": "SoundWave",
   "price": 129.99,
   "category": "Electronics",
   "originalPrice": null,
   "description": "Wireless Noise-Cancelling Headphones by SoundWave. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=700&q=82",
    "https://picsum.photos/seed/p1-2/600/600",
    "https://picsum.photos/seed/p1-3/600/600"
   ],
   "stock": 27,
   "ratingAvg": 4.2,
   "ratingCount": 63,
   "sold": 97,
   "isFeatured": false,
   "tags": [
    "electronics",
    "soundwave"
   ]
  },
  {
   "name": "Smart Watch Series 5",
   "brand": "TechFit",
   "price": 199,
   "category": "Electronics",
   "originalPrice": null,
   "description": "Smart Watch Series 5 by TechFit. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=700&q=82",
    "https://picsum.photos/seed/p2-2/600/600",
    "https://picsum.photos/seed/p2-3/600/600"
   ],
   "stock": 34,
   "ratingAvg": 4.9,
   "ratingCount": 116,
   "sold": 194,
   "isFeatured": false,
   "tags": [
    "electronics",
    "techfit"
   ]
  },
  {
   "name": "4K Action Camera",
   "brand": "ActionPro",
   "price": 149.5,
   "category": "Electronics",
   "originalPrice": 186.88,
   "description": "4K Action Camera by ActionPro. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=700&q=82",
    "https://picsum.photos/seed/p3-2/600/600",
    "https://picsum.photos/seed/p3-3/600/600"
   ],
   "stock": 41,
   "ratingAvg": 4.1,
   "ratingCount": 169,
   "sold": 291,
   "isFeatured": false,
   "tags": [
    "electronics",
    "actionpro"
   ]
  },
  {
   "name": "Portable Bluetooth Speaker",
   "brand": "SoundWave",
   "price": 59.99,
   "category": "Electronics",
   "originalPrice": null,
   "description": "Portable Bluetooth Speaker by SoundWave. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=700&q=82",
    "https://picsum.photos/seed/p4-2/600/600",
    "https://picsum.photos/seed/p4-3/600/600"
   ],
   "stock": 48,
   "ratingAvg": 4.8,
   "ratingCount": 222,
   "sold": 388,
   "isFeatured": true,
   "tags": [
    "electronics",
    "soundwave"
   ]
  },
  {
   "name": "14-inch Ultrabook Laptop",
   "brand": "NovaBook",
   "price": 899,
   "category": "Computers",
   "originalPrice": null,
   "description": "14-inch Ultrabook Laptop by NovaBook. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=700&q=82",
    "https://picsum.photos/seed/p5-2/600/600",
    "https://picsum.photos/seed/p5-3/600/600"
   ],
   "stock": 55,
   "ratingAvg": 4,
   "ratingCount": 275,
   "sold": 485,
   "isFeatured": false,
   "tags": [
    "computers",
    "novabook"
   ]
  },
  {
   "name": "Mechanical Gaming Keyboard",
   "brand": "KeyForge",
   "price": 79.9,
   "category": "Computers",
   "originalPrice": 99.88,
   "description": "Mechanical Gaming Keyboard by KeyForge. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=700&q=82",
    "https://picsum.photos/seed/p6-2/600/600",
    "https://picsum.photos/seed/p6-3/600/600"
   ],
   "stock": 62,
   "ratingAvg": 4.7,
   "ratingCount": 328,
   "sold": 582,
   "isFeatured": false,
   "tags": [
    "computers",
    "keyforge"
   ]
  },
  {
   "name": "Wireless Ergonomic Mouse",
   "brand": "KeyForge",
   "price": 34.99,
   "category": "Computers",
   "originalPrice": null,
   "description": "Wireless Ergonomic Mouse by KeyForge. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://images.unsplash.com/photo-1527814050087-3793815479db?auto=format&fit=crop&w=700&q=82",
    "https://picsum.photos/seed/p7-2/600/600",
    "https://picsum.photos/seed/p7-3/600/600"
   ],
   "stock": 69,
   "ratingAvg": 3.9,
   "ratingCount": 381,
   "sold": 679,
   "isFeatured": false,
   "tags": [
    "computers",
    "keyforge"
   ]
  },
  {
   "name": "1TB Portable SSD",
   "brand": "DataVault",
   "price": 109,
   "category": "Computers",
   "originalPrice": null,
   "description": "1TB Portable SSD by DataVault. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=700&q=82",
    "https://picsum.photos/seed/p8-2/600/600",
    "https://picsum.photos/seed/p8-3/600/600"
   ],
   "stock": 76,
   "ratingAvg": 4.6,
   "ratingCount": 34,
   "sold": 776,
   "isFeatured": true,
   "tags": [
    "computers",
    "datavault"
   ]
  },
  {
   "name": "Air Fryer 5L",
   "brand": "CookEase",
   "price": 89.99,
   "category": "Home & Kitchen",
   "originalPrice": 112.49,
   "description": "Air Fryer 5L by CookEase. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=700&q=82",
    "https://picsum.photos/seed/p9-2/600/600",
    "https://picsum.photos/seed/p9-3/600/600"
   ],
   "stock": 83,
   "ratingAvg": 3.8,
   "ratingCount": 87,
   "sold": 873,
   "isFeatured": false,
   "tags": [
    "home & kitchen",
    "cookease"
   ]
  },
  {
   "name": "Programmable Coffee Maker",
   "brand": "BrewMate",
   "price": 69,
   "category": "Home & Kitchen",
   "originalPrice": null,
   "description": "Programmable Coffee Maker by BrewMate. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=700&q=82",
    "https://picsum.photos/seed/p10-2/600/600",
    "https://picsum.photos/seed/p10-3/600/600"
   ],
   "stock": 90,
   "ratingAvg": 4.5,
   "ratingCount": 140,
   "sold": 70,
   "isFeatured": false,
   "tags": [
    "home & kitchen",
    "brewmate"
   ]
  },
  {
   "name": "Non-stick Cookware Set (10 pcs)",
   "brand": "CookEase",
   "price": 119.5,
   "category": "Home & Kitchen",
   "originalPrice": null,
   "description": "Non-stick Cookware Set (10 pcs) by CookEase. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://picsum.photos/seed/p11-1/600/600",
    "https://picsum.photos/seed/p11-2/600/600",
    "https://picsum.photos/seed/p11-3/600/600"
   ],
   "stock": 97,
   "ratingAvg": 3.7,
   "ratingCount": 193,
   "sold": 167,
   "isFeatured": false,
   "tags": [
    "home & kitchen",
    "cookease"
   ]
  },
  {
   "name": "Robot Vacuum Cleaner",
   "brand": "CleanBot",
   "price": 249,
   "category": "Home & Kitchen",
   "originalPrice": 311.25,
   "description": "Robot Vacuum Cleaner by CleanBot. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://picsum.photos/seed/p12-1/600/600",
    "https://picsum.photos/seed/p12-2/600/600",
    "https://picsum.photos/seed/p12-3/600/600"
   ],
   "stock": 24,
   "ratingAvg": 4.4,
   "ratingCount": 246,
   "sold": 264,
   "isFeatured": true,
   "tags": [
    "home & kitchen",
    "cleanbot"
   ]
  },
  {
   "name": "Classic Cotton T-Shirt",
   "brand": "UrbanLine",
   "price": 19.99,
   "category": "Fashion",
   "originalPrice": null,
   "description": "Classic Cotton T-Shirt by UrbanLine. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=700&q=82",
    "https://picsum.photos/seed/p13-2/600/600",
    "https://picsum.photos/seed/p13-3/600/600"
   ],
   "stock": 31,
   "ratingAvg": 3.6,
   "ratingCount": 299,
   "sold": 361,
   "isFeatured": false,
   "tags": [
    "fashion",
    "urbanline"
   ]
  },
  {
   "name": "Slim Fit Denim Jeans",
   "brand": "UrbanLine",
   "price": 49.9,
   "category": "Fashion",
   "originalPrice": null,
   "description": "Slim Fit Denim Jeans by UrbanLine. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=700&q=82",
    "https://picsum.photos/seed/p14-2/600/600",
    "https://picsum.photos/seed/p14-3/600/600"
   ],
   "stock": 38,
   "ratingAvg": 4.3,
   "ratingCount": 352,
   "sold": 458,
   "isFeatured": false,
   "tags": [
    "fashion",
    "urbanline"
   ]
  },
  {
   "name": "Running Sneakers",
   "brand": "StrideX",
   "price": 74.99,
   "category": "Fashion",
   "originalPrice": 93.74,
   "description": "Running Sneakers by StrideX. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=700&q=82",
    "https://picsum.photos/seed/p15-2/600/600",
    "https://picsum.photos/seed/p15-3/600/600"
   ],
   "stock": 45,
   "ratingAvg": 3.5,
   "ratingCount": 405,
   "sold": 555,
   "isFeatured": false,
   "tags": [
    "fashion",
    "stridex"
   ]
  },
  {
   "name": "Leather Crossbody Bag",
   "brand": "Lumina",
   "price": 89,
   "category": "Fashion",
   "originalPrice": null,
   "description": "Leather Crossbody Bag by Lumina. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=700&q=82",
    "https://picsum.photos/seed/p16-2/600/600",
    "https://picsum.photos/seed/p16-3/600/600"
   ],
   "stock": 52,
   "ratingAvg": 4.2,
   "ratingCount": 58,
   "sold": 652,
   "isFeatured": true,
   "tags": [
    "fashion",
    "lumina"
   ]
  },
  {
   "name": "The Art of Clean Code",
   "brand": "PageTurner Press",
   "price": 32.5,
   "category": "Books",
   "originalPrice": null,
   "description": "The Art of Clean Code by PageTurner Press. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=700&q=82",
    "https://picsum.photos/seed/p17-2/600/600",
    "https://picsum.photos/seed/p17-3/600/600"
   ],
   "stock": 59,
   "ratingAvg": 4.9,
   "ratingCount": 111,
   "sold": 749,
   "isFeatured": false,
   "tags": [
    "books",
    "pageturner press"
   ]
  },
  {
   "name": "Mastering JavaScript",
   "brand": "PageTurner Press",
   "price": 41,
   "category": "Books",
   "originalPrice": 51.25,
   "description": "Mastering JavaScript by PageTurner Press. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://images.unsplash.com/photo-1519682337058-a94d519337bc?auto=format&fit=crop&w=700&q=82",
    "https://picsum.photos/seed/p18-2/600/600",
    "https://picsum.photos/seed/p18-3/600/600"
   ],
   "stock": 66,
   "ratingAvg": 4.1,
   "ratingCount": 164,
   "sold": 846,
   "isFeatured": false,
   "tags": [
    "books",
    "pageturner press"
   ]
  },
  {
   "name": "World History Illustrated",
   "brand": "Atlas Books",
   "price": 27.99,
   "category": "Books",
   "originalPrice": null,
   "description": "World History Illustrated by Atlas Books. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?auto=format&fit=crop&w=700&q=82",
    "https://picsum.photos/seed/p19-2/600/600",
    "https://picsum.photos/seed/p19-3/600/600"
   ],
   "stock": 73,
   "ratingAvg": 4.8,
   "ratingCount": 217,
   "sold": 43,
   "isFeatured": false,
   "tags": [
    "books",
    "atlas books"
   ]
  },
  {
   "name": "Mindful Habits Journal",
   "brand": "Atlas Books",
   "price": 14.5,
   "category": "Books",
   "originalPrice": null,
   "description": "Mindful Habits Journal by Atlas Books. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://images.unsplash.com/photo-1455390582262-044c301e9c9e?auto=format&fit=crop&w=700&q=82",
    "https://picsum.photos/seed/p20-2/600/600",
    "https://picsum.photos/seed/p20-3/600/600"
   ],
   "stock": 80,
   "ratingAvg": 4,
   "ratingCount": 270,
   "sold": 140,
   "isFeatured": true,
   "tags": [
    "books",
    "atlas books"
   ]
  },
  {
   "name": "Yoga Mat Non-slip",
   "brand": "FlexFit",
   "price": 24.99,
   "category": "Sports & Outdoors",
   "originalPrice": 31.24,
   "description": "Yoga Mat Non-slip by FlexFit. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://picsum.photos/seed/p21-1/600/600",
    "https://picsum.photos/seed/p21-2/600/600",
    "https://picsum.photos/seed/p21-3/600/600"
   ],
   "stock": 87,
   "ratingAvg": 4.7,
   "ratingCount": 323,
   "sold": 237,
   "isFeatured": false,
   "tags": [
    "sports & outdoors",
    "flexfit"
   ]
  },
  {
   "name": "Adjustable Dumbbell Set",
   "brand": "IronCore",
   "price": 139,
   "category": "Sports & Outdoors",
   "originalPrice": null,
   "description": "Adjustable Dumbbell Set by IronCore. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=700&q=82",
    "https://picsum.photos/seed/p22-2/600/600",
    "https://picsum.photos/seed/p22-3/600/600"
   ],
   "stock": 94,
   "ratingAvg": 3.9,
   "ratingCount": 376,
   "sold": 334,
   "isFeatured": false,
   "tags": [
    "sports & outdoors",
    "ironcore"
   ]
  },
  {
   "name": "Insulated Water Bottle 1L",
   "brand": "FlexFit",
   "price": 21.5,
   "category": "Sports & Outdoors",
   "originalPrice": null,
   "description": "Insulated Water Bottle 1L by FlexFit. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://images.unsplash.com/photo-1523362628745-0c100150b504?auto=format&fit=crop&w=700&q=82",
    "https://picsum.photos/seed/p23-2/600/600",
    "https://picsum.photos/seed/p23-3/600/600"
   ],
   "stock": 21,
   "ratingAvg": 4.6,
   "ratingCount": 29,
   "sold": 431,
   "isFeatured": false,
   "tags": [
    "sports & outdoors",
    "flexfit"
   ]
  },
  {
   "name": "Camping Tent 4-person",
   "brand": "TrailMate",
   "price": 159,
   "category": "Sports & Outdoors",
   "originalPrice": 198.75,
   "description": "Camping Tent 4-person by TrailMate. High quality, reliable and great value. Includes manufacturer warranty and fast shipping.",
   "images": [
    "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=700&q=82",
    "https://picsum.photos/seed/p24-2/600/600",
    "https://picsum.photos/seed/p24-3/600/600"
   ],
   "stock": 28,
   "ratingAvg": 3.8,
   "ratingCount": 82,
   "sold": 528,
   "isFeatured": true,
   "tags": [
    "sports & outdoors",
    "trailmate"
   ]
  }
 ],
 "coupons": [
  {
   "code": "WELCOME10",
   "discountType": "percent",
   "discountValue": 10,
   "minOrderAmount": 30,
   "maxDiscount": 50
  }
 ],
 "demoAddress": {
  "label": "Home",
  "fullName": "Demo User",
  "phone": "+1 555 0100",
  "street": "123 Market Street",
  "city": "Springfield",
  "state": "IL",
  "postalCode": "62701",
  "country": "United States",
  "isDefault": true
 },
 "home": {
  "slides": [
   {
    "theme": "s1",
    "title": "Big deals on top electronics",
    "text": "Headphones, smart watches, cameras and more at unbeatable prices.",
    "link": "products.html?onSale=true",
    "cta": "Shop deals"
   },
   {
    "theme": "s2",
    "title": "New season, new style",
    "text": "Fresh arrivals in fashion, home and outdoor gear.",
    "link": "products.html?new=true",
    "cta": "See what's new"
   },
   {
    "theme": "s3",
    "title": "Free shipping over $50",
    "text": "Stock up on your favorites and ship for free.",
    "link": "products.html?sort=popular",
    "cta": "Shop best sellers"
   }
  ],
  "sections": {
   "categories": true,
   "bestSellers": true,
   "deals": true,
   "newArrivals": true,
   "recommended": true,
   "trending": true,
   "categoryRows": true,
   "brands": true
  }
 }
};
