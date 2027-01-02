export interface KundliCity {
  id: string;
  name: string;
  state: string;
  country: string;
  lat: number;
  lng: number;
  tzOffsetHours: number;
  tzLabel: string;
  tzName?: string;
  aliases?: string[];
}

export const KUNDLI_CITIES: KundliCity[] = [
  // Delhi NCR & North India
  { id: "new-delhi", name: "New Delhi", state: "Delhi", country: "India", lat: 28.6139, lng: 77.2090, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Delhi", "Rohini", "Dwarka", "NCR"] },
  { id: "gurugram", name: "Gurugram", state: "Haryana", country: "India", lat: 28.4595, lng: 77.0266, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Gurgaon", "NCR"] },
  { id: "noida", name: "Noida", state: "Uttar Pradesh", country: "India", lat: 28.5355, lng: 77.3910, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Greater Noida", "Ghaziabad", "NCR"] },
  { id: "faridabad", name: "Faridabad", state: "Haryana", country: "India", lat: 28.4089, lng: 77.3178, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "chandigarh", name: "Chandigarh", state: "Chandigarh", country: "India", lat: 30.7333, lng: 76.7794, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Mohali", "Panchkula"] },
  { id: "jaipur", name: "Jaipur", state: "Rajasthan", country: "India", lat: 26.9124, lng: 75.7873, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "udaipur", name: "Udaipur", state: "Rajasthan", country: "India", lat: 24.5854, lng: 73.7125, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "jodhpur", name: "Jodhpur", state: "Rajasthan", country: "India", lat: 26.2389, lng: 73.0243, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "kota", name: "Kota", state: "Rajasthan", country: "India", lat: 25.2138, lng: 75.8648, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "lucknow", name: "Lucknow", state: "Uttar Pradesh", country: "India", lat: 26.8467, lng: 80.9462, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "kanpur", name: "Kanpur", state: "Uttar Pradesh", country: "India", lat: 26.4499, lng: 80.3319, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "varanasi", name: "Varanasi", state: "Uttar Pradesh", country: "India", lat: 25.3176, lng: 82.9739, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Kashi", "Banaras"] },
  { id: "prayagraj", name: "Prayagraj", state: "Uttar Pradesh", country: "India", lat: 25.4358, lng: 81.8463, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Allahabad"] },
  { id: "agra", name: "Agra", state: "Uttar Pradesh", country: "India", lat: 27.1767, lng: 78.0081, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Mathura"] },
  { id: "meerut", name: "Meerut", state: "Uttar Pradesh", country: "India", lat: 28.9845, lng: 77.7064, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "amritsar", name: "Amritsar", state: "Punjab", country: "India", lat: 31.6340, lng: 74.8723, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "ludhiana", name: "Ludhiana", state: "Punjab", country: "India", lat: 30.9010, lng: 75.8573, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "jalandhar", name: "Jalandhar", state: "Punjab", country: "India", lat: 31.3260, lng: 75.5762, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "dehradun", name: "Dehradun", state: "Uttarakhand", country: "India", lat: 30.3165, lng: 78.0322, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Rishikesh", "Haridwar"] },
  { id: "shimla", name: "Shimla", state: "Himachal Pradesh", country: "India", lat: 31.1048, lng: 77.1734, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "jammu", name: "Jammu", state: "Jammu & Kashmir", country: "India", lat: 32.7266, lng: 74.8570, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "srinagar", name: "Srinagar", state: "Jammu & Kashmir", country: "India", lat: 34.0837, lng: 74.7973, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },

  // West & Central India
  { id: "mumbai", name: "Mumbai", state: "Maharashtra", country: "India", lat: 19.0760, lng: 72.8777, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Bombay", "Thane", "Navi Mumbai"] },
  { id: "pune", name: "Pune", state: "Maharashtra", country: "India", lat: 18.5204, lng: 73.8567, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "nagpur", name: "Nagpur", state: "Maharashtra", country: "India", lat: 21.1458, lng: 79.0882, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "nashik", name: "Nashik", state: "Maharashtra", country: "India", lat: 19.9975, lng: 73.7898, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "ahmedabad", name: "Ahmedabad", state: "Gujarat", country: "India", lat: 23.0225, lng: 72.5714, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Gandhinagar"] },
  { id: "surat", name: "Surat", state: "Gujarat", country: "India", lat: 21.1702, lng: 72.8311, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "vadodara", name: "Vadodara", state: "Gujarat", country: "India", lat: 22.3072, lng: 73.1812, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Baroda"] },
  { id: "rajkot", name: "Rajkot", state: "Gujarat", country: "India", lat: 22.3039, lng: 70.8022, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "indore", name: "Indore", state: "Madhya Pradesh", country: "India", lat: 22.7196, lng: 75.8577, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Ujjain"] },
  { id: "bhopal", name: "Bhopal", state: "Madhya Pradesh", country: "India", lat: 23.2599, lng: 77.4126, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "jabalpur", name: "Jabalpur", state: "Madhya Pradesh", country: "India", lat: 23.1815, lng: 79.9864, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "gwalior", name: "Gwalior", state: "Madhya Pradesh", country: "India", lat: 26.2183, lng: 78.1828, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "raipur", name: "Raipur", state: "Chhattisgarh", country: "India", lat: 21.2514, lng: 81.6296, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },

  // East & Northeast India
  { id: "kolkata", name: "Kolkata", state: "West Bengal", country: "India", lat: 22.5726, lng: 88.3639, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Calcutta", "Howrah"] },
  { id: "siliguri", name: "Siliguri", state: "West Bengal", country: "India", lat: 26.7271, lng: 88.3953, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "patna", name: "Patna", state: "Bihar", country: "India", lat: 25.5941, lng: 85.1376, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "ranchi", name: "Ranchi", state: "Jharkhand", country: "India", lat: 23.3441, lng: 85.3096, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Jamshedpur"] },
  { id: "bhubaneswar", name: "Bhubaneswar", state: "Odisha", country: "India", lat: 20.2961, lng: 85.8245, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Puri", "Cuttack"] },
  { id: "guwahati", name: "Guwahati", state: "Assam", country: "India", lat: 26.1445, lng: 91.7362, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },

  // South India
  { id: "bengaluru", name: "Bengaluru", state: "Karnataka", country: "India", lat: 12.9716, lng: 77.5946, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Bangalore"] },
  { id: "mysuru", name: "Mysuru", state: "Karnataka", country: "India", lat: 12.2958, lng: 76.6394, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Mysore"] },
  { id: "mangaluru", name: "Mangaluru", state: "Karnataka", country: "India", lat: 12.9141, lng: 74.8560, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Mangalore", "Udupi"] },
  { id: "hyderabad", name: "Hyderabad", state: "Telangana", country: "India", lat: 17.3850, lng: 78.4867, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Secunderabad"] },
  { id: "visakhapatnam", name: "Visakhapatnam", state: "Andhra Pradesh", country: "India", lat: 17.6868, lng: 83.2185, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Vizag"] },
  { id: "vijayawada", name: "Vijayawada", state: "Andhra Pradesh", country: "India", lat: 16.5062, lng: 80.6480, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "chennai", name: "Chennai", state: "Tamil Nadu", country: "India", lat: 13.0827, lng: 80.2707, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Madras"] },
  { id: "coimbatore", name: "Coimbatore", state: "Tamil Nadu", country: "India", lat: 11.0168, lng: 76.9558, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "madurai", name: "Madurai", state: "Tamil Nadu", country: "India", lat: 9.9252, lng: 78.1198, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)" },
  { id: "kochi", name: "Kochi", state: "Kerala", country: "India", lat: 9.9312, lng: 76.2673, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Ernakulam", "Cochin"] },
  { id: "thiruvananthapuram", name: "Thiruvananthapuram", state: "Kerala", country: "India", lat: 8.5241, lng: 76.9366, tzOffsetHours: 5.5, tzLabel: "IST (+05:30)", aliases: ["Trivandrum"] },

  // NRI & International Cities
  { id: "london", name: "London", state: "England", country: "United Kingdom", lat: 51.5074, lng: -0.1278, tzOffsetHours: 0, tzLabel: "GMT/BST (+00:00)", tzName: "Europe/London" },
  { id: "manchester", name: "Manchester", state: "England", country: "United Kingdom", lat: 53.4808, lng: -2.2426, tzOffsetHours: 0, tzLabel: "GMT/BST (+00:00)", tzName: "Europe/London" },
  { id: "birmingham", name: "Birmingham", state: "England", country: "United Kingdom", lat: 52.4862, lng: -1.8904, tzOffsetHours: 0, tzLabel: "GMT/BST (+00:00)", tzName: "Europe/London" },
  { id: "new-york", name: "New York", state: "New York", country: "United States", lat: 40.7128, lng: -74.0060, tzOffsetHours: -5, tzLabel: "EST/EDT (-05:00)", tzName: "America/New_York", aliases: ["NYC", "New Jersey", "Edison"] },
  { id: "chicago", name: "Chicago", state: "Illinois", country: "United States", lat: 41.8781, lng: -87.6298, tzOffsetHours: -6, tzLabel: "CST/CDT (-06:00)", tzName: "America/Chicago" },
  { id: "dallas", name: "Dallas", state: "Texas", country: "United States", lat: 32.7767, lng: -96.7970, tzOffsetHours: -6, tzLabel: "CST/CDT (-06:00)", tzName: "America/Chicago", aliases: ["Houston", "Austin"] },
  { id: "san-jose", name: "San Jose", state: "California", country: "United States", lat: 37.3382, lng: -121.8863, tzOffsetHours: -8, tzLabel: "PST/PDT (-08:00)", tzName: "America/Los_Angeles", aliases: ["Bay Area", "San Francisco"] },
  { id: "seattle", name: "Seattle", state: "Washington", country: "United States", lat: 47.6062, lng: -122.3321, tzOffsetHours: -8, tzLabel: "PST/PDT (-08:00)", tzName: "America/Los_Angeles" },
  { id: "toronto", name: "Toronto", state: "Ontario", country: "Canada", lat: 43.6532, lng: -79.3832, tzOffsetHours: -5, tzLabel: "EST/EDT (-05:00)", tzName: "America/Toronto", aliases: ["Brampton", "Mississauga"] },
  { id: "vancouver", name: "Vancouver", state: "British Columbia", country: "Canada", lat: 49.2827, lng: -123.1207, tzOffsetHours: -8, tzLabel: "PST/PDT (-08:00)", tzName: "America/Vancouver", aliases: ["Surrey"] },
  { id: "dubai", name: "Dubai", state: "Dubai", country: "UAE", lat: 25.2048, lng: 55.2708, tzOffsetHours: 4, tzLabel: "GST (+04:00)", tzName: "Asia/Dubai", aliases: ["Abu Dhabi", "Sharjah"] },
  { id: "singapore", name: "Singapore", state: "Singapore", country: "Singapore", lat: 1.3521, lng: 103.8198, tzOffsetHours: 8, tzLabel: "SGT (+08:00)", tzName: "Asia/Singapore" },
  { id: "sydney", name: "Sydney", state: "NSW", country: "Australia", lat: -33.8688, lng: 151.2093, tzOffsetHours: 10, tzLabel: "AEST/AEDT (+10:00)", tzName: "Australia/Sydney" },
  { id: "melbourne", name: "Melbourne", state: "VIC", country: "Australia", lat: -37.8136, lng: 144.9631, tzOffsetHours: 10, tzLabel: "AEST/AEDT (+10:00)", tzName: "Australia/Melbourne" },
  { id: "auckland", name: "Auckland", state: "Auckland", country: "New Zealand", lat: -36.8485, lng: 174.7633, tzOffsetHours: 12, tzLabel: "NZST/NZDT (+12:00)", tzName: "Pacific/Auckland" },
  { id: "frankfurt", name: "Frankfurt", state: "Hesse", country: "Germany", lat: 50.1109, lng: 8.6821, tzOffsetHours: 1, tzLabel: "CET/CEST (+01:00)", tzName: "Europe/Berlin", aliases: ["Munich", "Berlin"] },
];

export function searchKundliCities(query: string, limit = 14): KundliCity[] {
  const q = query.trim().toLowerCase();
  if (!q) return KUNDLI_CITIES.slice(0, limit);
  const scored: { city: KundliCity; score: number }[] = [];
  for (const city of KUNDLI_CITIES) {
    const nameL = city.name.toLowerCase();
    const stateL = city.state.toLowerCase();
    const countryL = city.country.toLowerCase();
    const aliasesL = (city.aliases ?? []).map((a) => a.toLowerCase());

    let score = 0;
    if (nameL === q) score = 100;
    else if (nameL.startsWith(q)) score = 90;
    else if (aliasesL.some((a) => a === q || a.startsWith(q))) score = 80;
    else if (nameL.includes(q)) score = 60;
    else if (aliasesL.some((a) => a.includes(q))) score = 50;
    else if (stateL.includes(q) || countryL.includes(q)) score = 30;

    if (score > 0) scored.push({ city, score });
  }
  scored.sort((a, b) => b.score - a.score || a.city.name.localeCompare(b.city.name));
  return scored.slice(0, limit).map((x) => x.city);
}

export function findCityByName(name?: string): KundliCity | undefined {
  if (!name) return undefined;
  const q = name.trim().toLowerCase();
  return KUNDLI_CITIES.find(
    (c) =>
      c.name.toLowerCase() === q ||
      c.id === q ||
      `${c.name.toLowerCase()}, ${c.state.toLowerCase()}` === q ||
      (c.aliases ?? []).some((a) => a.toLowerCase() === q)
  );
}
