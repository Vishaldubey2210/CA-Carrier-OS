export interface IndiaStateDefinition {
  code: string;
  name: string;
  region: 'NORTH' | 'WEST' | 'SOUTH' | 'EAST' | 'CENTRAL' | 'NORTHEAST';
  districts: string[];
}

export const INDIA_STATES_AND_DISTRICTS: IndiaStateDefinition[] = [
  {
    code: 'MH',
    name: 'Maharashtra',
    region: 'WEST',
    districts: ['Mumbai', 'Pune', 'Thane', 'Navi Mumbai', 'Nagpur', 'Nashik', 'Aurangabad', 'Kolhapur', 'Solapur', 'Amravati', 'Sangli', 'Satara', 'Jalgaon'],
  },
  {
    code: 'KA',
    name: 'Karnataka',
    region: 'SOUTH',
    districts: ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi-Dharwad', 'Belagavi', 'Kalaburagi', 'Shivamogga', 'Udupi', 'Tumakuru', 'Davangere'],
  },
  {
    code: 'DL',
    name: 'Delhi',
    region: 'NORTH',
    districts: ['New Delhi', 'South Delhi', 'Central Delhi', 'North Delhi', 'East Delhi', 'West Delhi', 'Dwarka', 'Rohini'],
  },
  {
    code: 'HR',
    name: 'Haryana',
    region: 'NORTH',
    districts: ['Gurugram', 'Faridabad', 'Panipat', 'Ambala', 'Karnal', 'Hisar', 'Rohtak', 'Sonipat', 'Panchkula'],
  },
  {
    code: 'UP',
    name: 'Uttar Pradesh',
    region: 'NORTH',
    districts: ['Noida', 'Greater Noida', 'Ghaziabad', 'Lucknow', 'Kanpur', 'Varanasi', 'Agra', 'Prayagraj', 'Meerut', 'Bareilly', 'Gorakhpur', 'Aligarh', 'Moradabad'],
  },
  {
    code: 'TN',
    name: 'Tamil Nadu',
    region: 'SOUTH',
    districts: ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem', 'Tirunelveli', 'Erode', 'Vellore', 'Thanjavur', 'Hosur'],
  },
  {
    code: 'TG',
    name: 'Telangana',
    region: 'SOUTH',
    districts: ['Hyderabad', 'Warangal', 'Nizamabad', 'Khammam', 'Karimnagar', 'Secunderabad', 'Rangareddy'],
  },
  {
    code: 'GJ',
    name: 'Gujarat',
    region: 'WEST',
    districts: ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Gandhinagar', 'Bhavnagar', 'Jamnagar', 'Junagadh', 'Anand', 'Vapi'],
  },
  {
    code: 'WB',
    name: 'West Bengal',
    region: 'EAST',
    districts: ['Kolkata', 'Howrah', 'Salt Lake', 'Siliguri', 'Durgapur', 'Asansol', 'Kharagpur', 'Burdwan'],
  },
  {
    code: 'RJ',
    name: 'Rajasthan',
    region: 'NORTH',
    districts: ['Jaipur', 'Udaipur', 'Jodhpur', 'Kota', 'Ajmer', 'Bikaner', 'Alwar', 'Bhilwara', 'Sikar'],
  },
  {
    code: 'KL',
    name: 'Kerala',
    region: 'SOUTH',
    districts: ['Kochi', 'Thiruvananthapuram', 'Kozhikode', 'Thrissur', 'Kollam', 'Kannur', 'Kottayam', 'Palakkad'],
  },
  {
    code: 'AP',
    name: 'Andhra Pradesh',
    region: 'SOUTH',
    districts: ['Visakhapatnam', 'Vijayawada', 'Guntur', 'Tirupati', 'Kakinada', 'Rajahmundry', 'Nellore', 'Kurnool'],
  },
  {
    code: 'MP',
    name: 'Madhya Pradesh',
    region: 'CENTRAL',
    districts: ['Indore', 'Bhopal', 'Jabalpur', 'Gwalior', 'Ujjain', 'Sagar', 'Rewa', 'Satna'],
  },
  {
    code: 'PB',
    name: 'Punjab',
    region: 'NORTH',
    districts: ['Mohali', 'Ludhiana', 'Amritsar', 'Jalandhar', 'Patiala', 'Bathinda', 'Pathankot'],
  },
  {
    code: 'CH',
    name: 'Chandigarh',
    region: 'NORTH',
    districts: ['Chandigarh'],
  },
  {
    code: 'BR',
    name: 'Bihar',
    region: 'EAST',
    districts: ['Patna', 'Gaya', 'Muzaffarpur', 'Bhagalpur', 'Darbhanga', 'Purnia'],
  },
  {
    code: 'OR',
    name: 'Odisha',
    region: 'EAST',
    districts: ['Bhubaneswar', 'Cuttack', 'Rourkela', 'Sambalpur', 'Berhampur', 'Puri'],
  },
  {
    code: 'JH',
    name: 'Jharkhand',
    region: 'EAST',
    districts: ['Ranchi', 'Jamshedpur', 'Dhanbad', 'Bokaro', 'Hazaribagh'],
  },
  {
    code: 'CG',
    name: 'Chhattisgarh',
    region: 'CENTRAL',
    districts: ['Raipur', 'Bhilai', 'Bilaspur', 'Korba', 'Durg'],
  },
  {
    code: 'AS',
    name: 'Assam',
    region: 'NORTHEAST',
    districts: ['Guwahati', 'Dibrugarh', 'Silchar', 'Jorhat', 'Tezpur'],
  },
  {
    code: 'UK',
    name: 'Uttarakhand',
    region: 'NORTH',
    districts: ['Dehradun', 'Haridwar', 'Roorkee', 'Haldwani', 'Nainital', 'Rishikesh'],
  },
  {
    code: 'HP',
    name: 'Himachal Pradesh',
    region: 'NORTH',
    districts: ['Shimla', 'Solan', 'Dharamshala', 'Mandi', 'Baddi'],
  },
  {
    code: 'GA',
    name: 'Goa',
    region: 'WEST',
    districts: ['Panaji', 'Margao', 'Vasco da Gama', 'Mapusa'],
  },
  {
    code: 'JK',
    name: 'Jammu & Kashmir',
    region: 'NORTH',
    districts: ['Srinagar', 'Jammu', 'Anantnag', 'Udhampur'],
  },
  {
    code: 'TR',
    name: 'Tripura',
    region: 'NORTHEAST',
    districts: ['Agartala'],
  },
  {
    code: 'ML',
    name: 'Meghalaya',
    region: 'NORTHEAST',
    districts: ['Shillong'],
  },
  {
    code: 'MN',
    name: 'Manipur',
    region: 'NORTHEAST',
    districts: ['Imphal'],
  },
  {
    code: 'NL',
    name: 'Nagaland',
    region: 'NORTHEAST',
    districts: ['Kohima', 'Dimapur'],
  },
  {
    code: 'AR',
    name: 'Arunachal Pradesh',
    region: 'NORTHEAST',
    districts: ['Itanagar'],
  },
  {
    code: 'MZ',
    name: 'Mizoram',
    region: 'NORTHEAST',
    districts: ['Aizawl'],
  },
  {
    code: 'SK',
    name: 'Sikkim',
    region: 'NORTHEAST',
    districts: ['Gangtok'],
  },
  {
    code: 'PY',
    name: 'Puducherry',
    region: 'SOUTH',
    districts: ['Puducherry'],
  },
  {
    code: 'LA',
    name: 'Ladakh',
    region: 'NORTH',
    districts: ['Leh', 'Kargil'],
  },
  {
    code: 'AN',
    name: 'Andaman & Nicobar Islands',
    region: 'SOUTH',
    districts: ['Port Blair'],
  },
  {
    code: 'DN',
    name: 'Dadra & Nagar Haveli and Daman & Diu',
    region: 'WEST',
    districts: ['Daman', 'Silvassa'],
  },
  {
    code: 'LD',
    name: 'Lakshadweep',
    region: 'SOUTH',
    districts: ['Kavaratti'],
  },
];

export function findStateByCityOrDistrict(cityOrDistrict: string): string {
  const lower = (cityOrDistrict || '').trim().toLowerCase();
  if (!lower) return 'India (Pan-India)';
  for (const st of INDIA_STATES_AND_DISTRICTS) {
    if (st.name.toLowerCase() === lower) return st.name;
    if (st.districts.some((d) => lower.includes(d.toLowerCase()) || d.toLowerCase().includes(lower))) {
      return st.name;
    }
  }
  return 'India (Pan-India)';
}

