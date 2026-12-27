import { sampleMenu } from '../src/seed'
import type { products } from './schema'

// Illustrative starting prices in rupees. Restaurant prices live in menu_items.
export function productLibrary() {
  const rows: (typeof products.$inferInsert)[] = sampleMenu().map((d) => ({
    name: d.name,
    category: d.category,
    price: d.price,
    photo: d.photo,
    diet: d.veg,
    starter: true,
    description: d.allergens ? 'Contains ' + d.allergens.toLowerCase() : '',
  }))
  function group(category: string, rupees: number, names: string, diet: 'Veg' | 'Non-veg' | 'Egg' = 'Veg') {
    for (const name of names.split('|'))
      rows.push({ name, category, price: rupees * 100, diet, starter: false, photo: null, description: '' })
  }
  function packs(category: string, names: string, sizes: Record<string, number>) {
    for (const name of names.split('|'))
      for (const [size, price] of Object.entries(sizes)) group(category, price, name + ' · ' + size)
  }
  packs(
    'Soft drinks',
    'Coca-Cola (Coke)|Pepsi|Campa Cola|Sprite|Thums Up|Fanta Orange|Limca|7UP|Mirinda Orange|Mountain Dew|Campa Orange|Campa Lemon',
    { '200 ml': 20, '250 ml': 25, '500 ml': 40, '750 ml': 50, '1 L': 65, '2 L': 100 },
  )
  packs(
    'Soft drinks',
    'Coca-Cola (Coke)|Coke Zero Sugar|Diet Coke|Pepsi|Pepsi Black|Campa Cola|Sprite|Thums Up|7UP|Mountain Dew',
    { '300 ml can': 45, '330 ml can': 55 },
  )
  packs(
    'Soft drinks',
    'Coke Zero Sugar|Pepsi Black|Campa Jeera|Jeeru|Bovonto|Fanta Apple|Duke’s Lemonade|Appy Fizz|B Fizz|Lahori Zeera',
    { '250 ml': 25, '500 ml': 45 },
  )
  packs('Water & soda', 'Bisleri|Kinley|Aquafina|Bailley|Campa Sure', {
    '250 ml': 10,
    '500 ml': 15,
    '1 L': 25,
  })
  packs('Water & soda', 'Kinley Soda|Schweppes Soda|Bisleri Soda|Catch Soda', {
    '300 ml': 30,
    '600 ml': 45,
  })
  packs('Water & soda', 'Schweppes Tonic Water|Schweppes Ginger Ale|Himalayan Sparkling Water|Perrier', {
    '250 ml': 100,
    '330 ml': 130,
  })
  packs(
    'Packaged juices',
    'Maaza|Slice|Frooti|Minute Maid Pulpy Orange|Real Mixed Fruit|Real Guava|Tropicana Apple|Tropicana Orange|Paper Boat Aam Panna|Paper Boat Jaljeera',
    { '200 ml': 25, '1 L': 110 },
  )
  packs(
    'Energy drinks',
    'Red Bull|Red Bull Sugarfree|Monster Energy|Sting|Gatorade Orange|Gatorade Blue Bolt',
    { '250 ml': 100 },
  )
  group(
    'Coolers',
    90,
    'Sweet Lime Soda|Salted Lime Soda|Fresh Lime Water|Masala Soda|Masala Coke|Jaljeera|Shikanji|Aam Panna|Kokum Sharbat|Rose Sharbat|Nannari Sharbat|Sugarcane Juice|Tender Coconut Water|Sol Kadhi',
  )
  group(
    'Mocktails',
    170,
    'Blue Lagoon|Mint Cooler|Watermelon Mojito|Peach Mojito|Passion Fruit Mojito|Virgin Piña Colada|Pineapple Cooler|Strawberry Fizz|Spiced Guava|Cucumber Mint Spritzer|Kala Khatta',
  )
  group(
    'Fresh juices',
    120,
    'Watermelon Juice|Orange Juice|Pineapple Juice|Apple Juice|Pomegranate Juice|Mosambi Juice|Mixed Fruit Juice|Carrot Juice|Grape Juice|ABC Juice|Mango Juice',
  )
  group(
    'Lassi & dairy',
    95,
    'Sweet Lassi|Salted Lassi|Chaas|Masala Buttermilk|Rose Lassi|Kesar Lassi|Badam Milk|Turmeric Milk|Hot Milk|Cold Milk|Rose Milk|Thandai',
  )
  group(
    'Shakes',
    160,
    'Chocolate Shake|Vanilla Shake|Strawberry Shake|Banana Shake|Mango Shake|Oreo Shake|Chikoo Shake|KitKat Shake|Caramel Shake|Blueberry Smoothie|Banana Peanut Butter Smoothie|Mixed Berry Smoothie',
  )
  group(
    'Tea',
    60,
    'Cutting Chai|Ginger Tea|Cardamom Chai|Lemon Tea|Black Tea|Green Tea|Tulsi Tea|Kashmiri Kahwa|Darjeeling Tea|Assam Tea|Kulhad Chai|Sulemani Chai|Masala Tea',
  )
  group('Tea', 130, 'Peach Iced Tea|Lemon Iced Tea|Bubble Tea|Matcha Latte|Iced Matcha Latte|Hibiscus Tea')
  group(
    'Coffee',
    130,
    'Filter Coffee|Espresso|Double Espresso|Americano|Flat White|Café Latte|Cappuccino|Mocha|Macchiato|Cold Brew|Cold Coffee|Iced Americano|Iced Latte|Caramel Latte|Hazelnut Latte|Frappé|Hot Chocolate',
  )
  group(
    'Breakfast',
    90,
    'Poha|Kanda Poha|Upma|Sabudana Khichdi|Aloo Puri|Chole Bhature|Bedmi Puri|Puri Bhaji|Misal Pav|Dalia|Moong Dal Chilla|Besan Chilla|Stuffed Kulcha|Methi Thepla|Fruit Bowl|Overnight Oats|Granola & Yogurt|Butter Toast',
  )
  group(
    'South Indian',
    100,
    'Idli|Rava Idli|Thatte Idli|Podi Idli|Mini Idli Sambar|Medu Vada|Dahi Vada|Pongal|Pesarattu|Appam|Idiyappam|Set Dosa|Plain Dosa|Onion Dosa|Ghee Roast Dosa|Rava Dosa|Onion Rava Dosa|Mysore Masala Dosa|Paper Dosa|Cheese Dosa|Neer Dosa|Podi Dosa|Onion Uttapam|Tomato Uttapam|Mixed Veg Uttapam|Bisi Bele Bath|Kerala Parotta',
  )
  group(
    'Street food',
    95,
    'Vada Pav|Pav Bhaji|Cheese Pav Bhaji|Dabeli|Kachori|Raj Kachori|Samosa Chaat|Pani Puri|Dahi Puri|Sev Puri|Bhel Puri|Papdi Chaat|Aloo Tikki Chaat|Ragda Pattice|Chana Chaat|Kathi Kebab Roll|Corn Chaat|Dhokla|Khandvi|Litti Chokha|Mirchi Bajji',
  )
  group(
    'Soups',
    140,
    'Tomato Soup|Cream of Mushroom|Veg Clear Soup|Veg Hot & Sour Soup|Veg Manchow Soup|Sweet Corn Soup|Lemon Coriander Soup|Rasam|Minestrone',
  )
  group(
    'Soups',
    175,
    'Chicken Manchow Soup|Chicken Clear Soup|Chicken Sweet Corn Soup|Chicken Hot & Sour Soup|Prawn Tom Yum',
    'Non-veg',
  )
  group(
    'Salads',
    150,
    'Green Salad|Kachumber Salad|Sprout Salad|Greek Salad|Chickpea Salad|Quinoa Salad|Grilled Paneer Salad|Fruit Salad|Cucumber Salad',
  )
  group(
    'Starters',
    200,
    'Hara Bhara Kebab|Dahi Kebab|Paneer Malai Tikka|Tandoori Mushroom|Tandoori Aloo|Veg Seekh Kebab|Achari Paneer Tikka|Soya Chaap|Malai Chaap|Masala Chaap|Corn Cheese Balls|Stuffed Mushroom|Paneer Pakora|Onion Pakora|Mixed Pakora|Crispy Corn|Veg Cutlet',
  )
  group(
    'Starters',
    305,
    'Chicken Tikka|Chicken Malai Tikka|Chicken 65|Afghani Chicken|Chicken Seekh Kebab|Mutton Seekh Kebab|Chicken Wings|Chicken Lollipop|Chicken Pakora|Chicken Reshmi Kebab|Chicken Nuggets|Fish Tikka|Fish Fry|Prawn Koliwada|Tandoori Prawns|Mutton Galouti Kebab',
    'Non-veg',
  )
  group(
    'Main course',
    245,
    'Dal Tadka|Dal Fry|Yellow Dal|Chana Masala|Pindi Chole|Rajma Masala|Kadhi Pakora|Malai Kofta|Aloo Gobi|Jeera Aloo|Dum Aloo|Aloo Matar|Bhindi Masala|Baingan Bharta|Mix Veg|Veg Kadai|Veg Kolhapuri|Navratan Korma|Mushroom Masala|Matar Mushroom|Kaju Curry|Veg Jalfrezi|Saag Aloo|Sarson Ka Saag|Veg Stew|Avial',
  )
  group(
    'Main course',
    285,
    'Palak Paneer|Paneer Tikka Masala|Shahi Paneer|Kadai Paneer|Paneer Lababdar|Matar Paneer|Paneer Bhurji|Paneer Korma|Paneer Do Pyaza|Paneer Pasanda|Paneer Handi|Paneer Kolhapuri|Methi Malai Matar',
  )
  group(
    'Main course',
    360,
    'Chicken Curry|Kadai Chicken|Chicken Tikka Masala|Chicken Korma|Chicken Chettinad|Chicken Kolhapuri|Chicken Handi|Chicken Do Pyaza|Methi Chicken|Chicken Saagwala|Chicken Keema|Chicken Stew|Mutton Curry|Mutton Korma|Rogan Josh|Keema Matar|Laal Maas|Goan Fish Curry|Kerala Fish Curry|Prawn Masala|Prawn Curry',
    'Non-veg',
  )
  group(
    'Egg specials',
    120,
    'Boiled Eggs|Masala Omelette|Cheese Omelette|Egg Bhurji|Egg Curry|Egg Roll|Egg Sandwich|Egg Fried Rice|Egg Noodles|French Toast|Egg Dosa|Egg Biryani',
    'Egg',
  )
  group(
    'Breads',
    50,
    'Phulka|Tandoori Roti|Butter Roti|Roomali Roti|Missi Roti|Makki Ki Roti|Plain Naan|Butter Naan|Cheese Naan|Peshawari Naan|Lachha Paratha|Plain Paratha|Aloo Paratha|Gobi Paratha|Paneer Paratha|Mooli Paratha|Ajwain Paratha|Amritsari Kulcha|Onion Kulcha|Bhatura|Puri|Pav|Extra Pav|Garlic Bread',
  )
  group(
    'Rice & pulao',
    160,
    'Steamed Rice|Jeera Rice|Peas Pulao|Veg Pulao|Kashmiri Pulao|Lemon Rice|Tamarind Rice|Coconut Rice|Curd Rice|Sambar Rice|Tomato Rice|Dal Khichdi|Masala Khichdi|Ghee Rice|Rajma Rice|Chole Rice|Kadhi Rice',
  )
  group(
    'Biryani',
    245,
    'Veg Biryani|Paneer Biryani|Mushroom Biryani|Hyderabadi Veg Dum Biryani|Soya Chaap Biryani|Kathal Biryani',
  )
  group(
    'Biryani',
    365,
    'Hyderabadi Chicken Dum Biryani|Lucknowi Chicken Biryani|Kolkata Chicken Biryani|Chicken Tikka Biryani|Boneless Chicken Biryani|Mutton Biryani|Mutton Dum Biryani|Prawn Biryani|Fish Biryani|Chicken Pulao',
    'Non-veg',
  )
  group(
    'Thali',
    260,
    'Mini Veg Thali|North Indian Thali|South Indian Meals|Gujarati Thali|Punjabi Thali|Rajasthani Thali|Deluxe Veg Thali|Jain Thali|Dal Baati Churma',
  )
  group('Thali', 340, 'Chicken Thali|Mutton Thali|Fish Thali', 'Non-veg')
  group(
    'Indo-Chinese',
    200,
    'Veg Manchurian|Chilli Paneer|Chilli Mushroom|Honey Chilli Potato|Chilli Garlic Potato|Veg Spring Roll|Veg Fried Rice|Schezwan Fried Rice|Veg Hakka Noodles|Veg Schezwan Noodles|Chilli Garlic Noodles|Veg Chow Mein|Veg Triple Rice|Crispy Veg|Paneer 65|Gobi 65|Veg Momos|Paneer Momos|Fried Veg Momos|Tandoori Veg Momos',
  )
  group(
    'Indo-Chinese',
    265,
    'Chicken Manchurian|Chicken Spring Roll|Chicken Fried Rice|Chicken Schezwan Rice|Chicken Hakka Noodles|Chicken Chow Mein|Chicken Momos|Fried Chicken Momos|Chilli Fish|Chilli Prawns',
    'Non-veg',
  )
  group(
    'Pizza',
    275,
    'Margherita Pizza|Farmhouse Pizza|Veg Supreme Pizza|Paneer Tikka Pizza|Corn & Cheese Pizza|Mushroom Pizza|Four Cheese Pizza|Pesto Pizza|Veggie Delight Pizza',
  )
  group('Pizza', 350, 'BBQ Chicken Pizza|Chicken Tikka Pizza|Pepperoni Pizza', 'Non-veg')
  group(
    'Pasta',
    240,
    'Penne Arrabbiata|Veg Alfredo Pasta|Pink Sauce Pasta|Pesto Pasta|Mac & Cheese|Spaghetti Pomodoro|Veg Lasagna|Aglio e Olio',
  )
  group(
    'Rolls & sandwiches',
    165,
    'Veg Kathi Roll|Paneer Kathi Roll|Soya Chaap Roll|Paneer Wrap|Falafel Wrap|Veg Sandwich|Cheese Sandwich|Grilled Veg Sandwich|Bombay Sandwich|Corn Cheese Sandwich|Paneer Tikka Sandwich|Veg Club Sandwich|Veg Burger|Aloo Tikki Burger|Paneer Burger|Cheese Veg Burger',
  )
  group(
    'Rolls & sandwiches',
    215,
    'Chicken Kathi Roll|Chicken Shawarma|Chicken Wrap|Chicken Sandwich|Chicken Club Sandwich|Chicken Burger|Crispy Chicken Burger|Fish Burger',
    'Non-veg',
  )
  group(
    'World kitchen',
    270,
    'Falafel Platter|Hummus & Pita|Veg Burrito Bowl|Veg Tacos|Cheese Quesadilla|Veg Sushi Roll|Veg Teriyaki Bowl|Tofu Stir Fry|Veg Ramen|Veg Pad Thai|Veg Thai Green Curry|Veg Thai Red Curry',
  )
  group(
    'Sides',
    80,
    'French Fries|Peri Peri Fries|Potato Wedges|Onion Rings|Cheese Fries|Nachos|Masala Peanuts|Masala Papad|Roasted Papad|Fried Papad|Plain Curd|Boondi Raita|Mixed Raita|Pineapple Raita|Mint Raita|Extra Sambar|Extra Chutney|Pickle',
  )
  group(
    'Extras',
    25,
    'Butter|Cheese Slice|Extra Cheese|Mint Chutney|Tamarind Chutney|Tomato Ketchup|Schezwan Sauce|Salsa|Garlic Dip|Extra Gravy|Ghee',
  )
  group(
    'Desserts',
    135,
    'Rasmalai|Rasgulla|Jalebi|Rabri|Gajar Halwa|Moong Dal Halwa|Sooji Halwa|Kheer|Phirni|Shahi Tukda|Malpua|Mysore Pak|Modak|Shrikhand|Kulfi Falooda|Fruit Custard|Chocolate Mousse|Eggless Chocolate Cake|Eggless Brownie|Eggless Waffle|Eggless Pancakes',
  )
  group(
    'Ice cream',
    120,
    'Vanilla Ice Cream|Chocolate Ice Cream|Strawberry Ice Cream|Mango Ice Cream|Butterscotch Ice Cream|Pista Ice Cream|Malai Kulfi|Kesar Pista Kulfi|Mango Kulfi|Cassata|Hot Chocolate Fudge|Banana Split|Falooda',
  )
  group(
    'Bakery',
    95,
    'Butter Croissant|Multigrain Toast|Bun Maska|Veg Puff|Paneer Puff|Cheese Garlic Bread|Garlic Toast|Eggless Muffin|Nankhatai|Butter Cookies',
  )
  return rows
}
