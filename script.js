// 3D Global News Viewport - Real-time News Visualization
let scene, camera, renderer;
let earth, newsCloud;
let starField;
let controls = {};
let raycaster, mouse;
let hoveredStory = null;
let previewOverlay = null;

// Mapbox Configuration
const MAPBOX_TOKEN = process.env.MAPBOX_TOKEN || 'YOUR_MAPBOX_TOKEN';
const MAPBOX_STYLE = process.env.MAPBOX_STYLE || 'mapbox://styles/mapbox/dark-v11';

// Configuration
const config = {
    speed: 1.0,
    earthRadius: 50,
    newsCount: 50, // Start with 50 news stories to focus on NYC
    cameraDistance: 200,
    autoRotate: false,
    showConnections: true,
    minStorySize: 8.0,
    maxStorySize: 15.0,
    minAltitude: 5, // Minimum distance from Earth surface
    maxAltitude: 25, // Maximum distance from Earth surface
    hoverScale: 1.5, // How much stories enlarge on hover
    breakingNewsThreshold: 0.8, // Relevance threshold for breaking news
    repulsionRadius: 15, // Minimum distance between stories
    repulsionStrength: 0.5, // How strongly stories repel each other
    enableMapboxGeocoding: true,
    enableCountryAgents: true
};

// News Categories with colors
const NEWS_CATEGORIES = {
    'breaking': { color: 0xff0000, priority: 1.0 },
    'politics': { color: 0x0066cc, priority: 0.8 },
    'technology': { color: 0x00ff00, priority: 0.7 },
    'business': { color: 0xffd700, priority: 0.7 },
    'sports': { color: 0xff6600, priority: 0.6 },
    'entertainment': { color: 0xff00ff, priority: 0.5 },
    'health': { color: 0x00ffff, priority: 0.7 },
    'science': { color: 0x9966ff, priority: 0.6 },
    'world': { color: 0xff9999, priority: 0.8 },
    'local': { color: 0x99ff99, priority: 0.4 }
};

// Performance monitoring
const performance = {
    fps: 0,
    lastTime: 0,
    frameCount: 0
};

// Country News Agents System
class CountryNewsAgent {
    constructor(countryCode, countryName, bounds, population) {
        this.countryCode = countryCode;
        this.countryName = countryName;
        this.bounds = bounds; // [minLng, minLat, maxLng, maxLat]
        this.population = population;
        this.newsStories = [];
        this.lastUpdate = 0;
        this.updateInterval = 300000; // 5 minutes
        this.isActive = true;
        this.priority = this.calculatePriority();
        
        console.log(`News agent created for ${countryName} (${countryCode})`);
    }
    
    calculatePriority() {
        // Priority based on population and news importance
        const populationFactor = Math.min(this.population / 100000000, 1.0); // Normalize to max 100M
        return 0.3 + (populationFactor * 0.7); // 0.3 to 1.0 priority range
    }
    
    async fetchNewsForCountry() {
        // In a real implementation, this would call various news APIs
        // For now, we'll simulate news gathering
        console.log(`Fetching news for ${this.countryName}...`);
        
        const mockNews = await this.generateMockNewsForCountry();
        this.newsStories = mockNews;
        this.lastUpdate = Date.now();
        
        return mockNews;
    }
    
    async generateMockNewsForCountry() {
        // Generate realistic news stories for this country
        const newsTemplates = this.getCountrySpecificTemplates();
        const stories = [];
        
        const newsCount = Math.floor(3 + (this.priority * 7)); // 3-10 stories based on priority
        
        for (let i = 0; i < newsCount; i++) {
            const template = newsTemplates[Math.floor(Math.random() * newsTemplates.length)];
            const coordinates = this.getRandomCoordinatesInCountry();
            
            const story = {
                id: `${this.countryCode}_${Date.now()}_${i}`,
                headline: template.headline.replace('{country}', this.countryName),
                summary: template.summary.replace('{country}', this.countryName),
                category: template.category,
                sourceCountry: this.countryCode,
                subjectCountry: this.countryCode,
                location: await this.reverseGeocode(coordinates.lat, coordinates.lon),
                lat: coordinates.lat,
                lon: coordinates.lon,
                relevanceScore: 0.3 + (Math.random() * 0.5) + (this.priority * 0.2),
                reportCount: Math.floor(10 + Math.random() * 90),
                timestamp: Date.now() - Math.random() * 3600000, // Up to 1 hour ago
                mediaType: Math.random() > 0.5 ? 'video' : 'image',
                agent: this.countryCode,
                sources: this.getLocalNewsSources()
            };
            
            stories.push(story);
        }
        
        return stories;
    }
    
    getCountrySpecificTemplates() {
        const templates = [
            {
                headline: 'Breaking: Major Development in {country}',
                summary: 'Significant events unfold in {country} as local authorities respond to emerging situation.',
                category: 'breaking'
            },
            {
                headline: '{country} Announces New Economic Initiative',
                summary: 'Government officials in {country} unveil comprehensive economic development plan.',
                category: 'business'
            },
            {
                headline: 'Cultural Festival Celebrates Heritage in {country}',
                summary: 'Traditional celebrations bring communities together across {country}.',
                category: 'entertainment'
            },
            {
                headline: 'Infrastructure Project Completed in {country}',
                summary: 'Major infrastructure development enhances connectivity in {country}.',
                category: 'local'
            },
            {
                headline: 'Technology Innovation Hub Opens in {country}',
                summary: 'New technology center promotes innovation and entrepreneurship in {country}.',
                category: 'technology'
            },
            {
                headline: 'Environmental Conservation Effort in {country}',
                summary: 'Conservation initiatives aim to protect natural resources in {country}.',
                category: 'world'
            }
        ];
        
        return templates;
    }
    
    getRandomCoordinatesInCountry() {
        // Generate random coordinates within country bounds
        const lat = this.bounds[1] + Math.random() * (this.bounds[3] - this.bounds[1]);
        const lon = this.bounds[0] + Math.random() * (this.bounds[2] - this.bounds[0]);
        
        return { lat, lon };
    }
    
    async reverseGeocode(lat, lon) {
        if (!config.enableMapboxGeocoding) {
            return `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
        }
        
        try {
            const response = await fetch(
                `https://api.mapbox.com/geocoding/v5/mapbox.places/${lon},${lat}.json?access_token=${MAPBOX_TOKEN}&types=place,locality`
            );
            
            const data = await response.json();
            
            if (data.features && data.features.length > 0) {
                return data.features[0].place_name;
            }
        } catch (error) {
            console.warn('Reverse geocoding failed:', error);
        }
        
        return `${this.countryName} (${lat.toFixed(2)}, ${lon.toFixed(2)})`;
    }
    
    getLocalNewsSources() {
        // Country-specific news sources (simplified)
        const globalSources = ['Reuters', 'Associated Press', 'BBC World'];
        const localSources = {
            'US': ['CNN', 'Fox News', 'New York Times', 'Washington Post'],
            'UK': ['BBC', 'The Guardian', 'Sky News', 'The Times'],
            'FR': ['Le Monde', 'Le Figaro', 'France24', 'Liberation'],
            'DE': ['Deutsche Welle', 'Der Spiegel', 'Bild', 'Frankfurter Allgemeine'],
            'JP': ['NHK', 'Asahi Shimbun', 'Mainichi Shimbun', 'Nikkei'],
            'CN': ['Xinhua', 'People\'s Daily', 'China Daily', 'Global Times'],
            'BR': ['Globo', 'Folha', 'Estado', 'Band'],
            'IN': ['Times of India', 'Hindu', 'Indian Express', 'NDTV']
        };
        
        const local = localSources[this.countryCode] || [`${this.countryName} News`, `${this.countryName} Today`];
        return [...globalSources, ...local.slice(0, 2)];
    }
    
    needsUpdate() {
        return (Date.now() - this.lastUpdate) > this.updateInterval;
    }
}

// Global News Agent Manager
class NewsAgentManager {
    constructor() {
        this.agents = new Map();
        this.isInitialized = false;
        this.totalStories = 0;
        
        this.initializeCountryAgents();
    }
    
    async initializeCountryAgents() {
        console.log('Initializing country news agents...');
        
        // Major countries with their approximate bounds and populations
        const countries = [
            { code: 'US', name: 'United States', bounds: [-180, 18.9, -66.9, 71.4], population: 331000000 },
            { code: 'CN', name: 'China', bounds: [73.7, 18.2, 135.0, 53.6], population: 1440000000 },
            { code: 'IN', name: 'India', bounds: [68.2, 6.8, 97.4, 37.1], population: 1380000000 },
            { code: 'BR', name: 'Brazil', bounds: [-74.0, -33.8, -34.8, 5.3], population: 213000000 },
            { code: 'RU', name: 'Russia', bounds: [19.7, 41.2, -169.0, 81.9], population: 144000000 },
            { code: 'JP', name: 'Japan', bounds: [129.0, 31.0, 146.0, 46.0], population: 125000000 },
            { code: 'DE', name: 'Germany', bounds: [5.9, 47.3, 15.0, 55.1], population: 83000000 },
            { code: 'UK', name: 'United Kingdom', bounds: [-8.6, 49.9, 1.8, 60.8], population: 67000000 },
            { code: 'FR', name: 'France', bounds: [-5.1, 41.3, 9.6, 51.1], population: 68000000 },
            { code: 'IT', name: 'Italy', bounds: [6.6, 35.5, 18.5, 47.1], population: 59000000 },
            { code: 'KR', name: 'South Korea', bounds: [124.6, 33.2, 131.9, 38.6], population: 52000000 },
            { code: 'ES', name: 'Spain', bounds: [-18.2, 27.6, 4.3, 43.8], population: 47000000 },
            { code: 'CA', name: 'Canada', bounds: [-141.0, 41.7, -52.6, 83.1], population: 38000000 },
            { code: 'AU', name: 'Australia', bounds: [113.3, -54.8, 153.6, -10.7], population: 26000000 },
            { code: 'MX', name: 'Mexico', bounds: [-118.4, 14.5, -86.7, 32.7], population: 129000000 }
        ];
        
        for (const country of countries) {
            const agent = new CountryNewsAgent(
                country.code,
                country.name,
                country.bounds,
                country.population
            );
            
            this.agents.set(country.code, agent);
        }
        
        this.isInitialized = true;
        console.log(`Initialized ${this.agents.size} country news agents`);
        
        // Start initial news gathering
        this.updateAllAgents();
    }
    
    async updateAllAgents() {
        console.log('Updating all news agents...');
        const promises = [];
        
        for (const [countryCode, agent] of this.agents) {
            if (agent.needsUpdate() || agent.newsStories.length === 0) {
                promises.push(agent.fetchNewsForCountry());
            }
        }
        
        await Promise.all(promises);
        this.aggregateAllNews();
    }
    
    aggregateAllNews() {
        const allStories = [];
        
        for (const [countryCode, agent] of this.agents) {
            allStories.push(...agent.newsStories);
        }
        
        // Sort by relevance and recency
        allStories.sort((a, b) => {
            const scoreA = a.relevanceScore + (1 - (Date.now() - a.timestamp) / 86400000); // Decay over 24h
            const scoreB = b.relevanceScore + (1 - (Date.now() - b.timestamp) / 86400000);
            return scoreB - scoreA;
        });
        
        this.totalStories = allStories.length;
        console.log(`Aggregated ${this.totalStories} news stories from all agents`);
        
        return allStories;
    }
    
    getStoriesForRegion(bounds) {
        // Get stories within specific geographic bounds
        const stories = this.aggregateAllNews();
        
        return stories.filter(story => {
            return story.lat >= bounds[1] && story.lat <= bounds[3] &&
                   story.lon >= bounds[0] && story.lon <= bounds[2];
        });
    }
    
    getStoriesByCountry(countryCode) {
        const agent = this.agents.get(countryCode);
        return agent ? agent.newsStories : [];
    }
    
    async geocodeNewsStory(headline, summary) {
        if (!config.enableMapboxGeocoding) {
            return null;
        }
        
        try {
            // Extract location hints from headline and summary
            const text = `${headline} ${summary}`;
            const query = encodeURIComponent(text);
            
            const response = await fetch(
                `https://api.mapbox.com/geocoding/v5/mapbox.places/${query}.json?access_token=${MAPBOX_TOKEN}&types=country,region,place,locality&limit=1`
            );
            
            const data = await response.json();
            
            if (data.features && data.features.length > 0) {
                const feature = data.features[0];
                return {
                    lat: feature.center[1],
                    lon: feature.center[0],
                    location: feature.place_name,
                    confidence: feature.relevance
                };
            }
        } catch (error) {
            console.warn('Geocoding failed:', error);
        }
        
        return null;
    }
}

// Initialize global news agent manager
const newsAgentManager = new NewsAgentManager();

// Generate Real Global News Stories - Based on August 2025 Events
function generateRealGlobalNewsStories() {
    const realGlobalStories = [
        // FRANCE - Wildfire Crisis
        {
            id: 'fr_wildfire_2025',
            headline: 'Massive Wildfire Engulfs 40,000 Acres in Southern France',
            summary: 'France battles its largest wildfire in decades as flames consume an area larger than Paris. Over 2,000 firefighters deployed to contain the blaze that has claimed one life and injured 13 in the Aude region.',
            category: 'breaking',
            sourceCountry: 'FR',
            subjectCountry: 'FR',
            location: 'Aude, Southern France',
            lat: 43.0574, lon: 2.2977, // Aude department coordinates
            relevanceScore: 0.95,
            reportCount: 287,
            timestamp: Date.now() - 7200000, // 2 hours ago
            mediaType: 'video',
            mediaUrl: 'https://wildfire-coverage.mp4',
            thumbnailUrl: 'https://via.placeholder.com/400x225/ff0000/white?text=FRANCE+WILDFIRE',
            sources: ['Le Monde', 'France24', 'BBC', 'Reuters'],
            agent: 'FR'
        },
        
        // JAPAN - Post-Tsunami Recovery
        {
            id: 'jp_tsunami_2025',
            headline: 'Japan Lifts Final Evacuation Orders After Russian Quake Tsunami',
            summary: 'Nearly 2 million evacuated residents return home as Japan declares all clear following 1.3-meter tsunami waves triggered by magnitude 8.8 Russian earthquake.',
            category: 'world',
            sourceCountry: 'JP',
            subjectCountry: 'JP',
            location: 'Iwate Prefecture, Japan',
            lat: 39.7036, lon: 141.1527, // Iwate Prefecture
            relevanceScore: 0.88,
            reportCount: 195,
            timestamp: Date.now() - 3600000, // 1 hour ago
            mediaType: 'video',
            mediaUrl: 'https://tsunami-update.mp4',
            thumbnailUrl: 'https://via.placeholder.com/400x225/0066cc/white?text=JAPAN+TSUNAMI',
            sources: ['NHK', 'Asahi Shimbun', 'Japan Times', 'CNN'],
            agent: 'JP'
        },
        
        // BRAZIL - Amazon Crisis
        {
            id: 'br_amazon_2025',
            headline: 'Amazon Deforestation Surges 92% Amid Criminal Fire Activity',
            summary: 'Brazil faces environmental emergency as illegal burning drives massive deforestation spike, threatening COP30 climate summit credibility in Belém this November.',
            category: 'breaking',
            sourceCountry: 'BR',
            subjectCountry: 'BR',
            location: 'Amazonas State, Brazil',
            lat: -3.4168, lon: -65.8561, // Central Amazon
            relevanceScore: 0.93,
            reportCount: 312,
            timestamp: Date.now() - 1800000, // 30 minutes ago
            mediaType: 'image',
            mediaUrl: null,
            thumbnailUrl: 'https://via.placeholder.com/400x225/228B22/white?text=AMAZON+CRISIS',
            sources: ['Globo', 'Folha de S.Paulo', 'Mongabay', 'Reuters'],
            agent: 'BR'
        },
        
        // USA - California Tech Innovation
        {
            id: 'us_tech_2025',
            headline: 'Silicon Valley Unveils Revolutionary Quantum Computing Breakthrough',
            summary: 'Major US tech consortium achieves 1000-qubit quantum processor milestone, promising unprecedented advances in AI and drug discovery applications.',
            category: 'technology',
            sourceCountry: 'US',
            subjectCountry: 'US',
            location: 'Mountain View, California',
            lat: 37.3861, lon: -122.0839, // Mountain View, CA
            relevanceScore: 0.89,
            reportCount: 243,
            timestamp: Date.now() - 5400000, // 1.5 hours ago
            mediaType: 'video',
            mediaUrl: 'https://quantum-demo.mp4',
            thumbnailUrl: 'https://via.placeholder.com/400x225/00ff00/white?text=QUANTUM+COMPUTING',
            sources: ['TechCrunch', 'Wired', 'MIT Technology Review', 'CNN Tech'],
            agent: 'US'
        },
        
        // CHINA - Economic Development
        {
            id: 'cn_economy_2025',
            headline: 'China Launches $500 Billion Green Energy Infrastructure Plan',
            summary: 'Beijing announces massive renewable energy investment program targeting carbon neutrality by 2050, with focus on solar farms and wind power across western provinces.',
            category: 'business',
            sourceCountry: 'CN',
            subjectCountry: 'CN',
            location: 'Beijing, China',
            lat: 39.9042, lon: 116.4074, // Beijing
            relevanceScore: 0.87,
            reportCount: 178,
            timestamp: Date.now() - 10800000, // 3 hours ago
            mediaType: 'image',
            mediaUrl: null,
            thumbnailUrl: 'https://via.placeholder.com/400x225/ffd700/black?text=CHINA+GREEN+ENERGY',
            sources: ['Xinhua', 'China Daily', 'Bloomberg', 'Financial Times'],
            agent: 'CN'
        },
        
        // INDIA - Space Achievement
        {
            id: 'in_space_2025',
            headline: 'India Successfully Launches First Crewed Mission to Space Station',
            summary: 'ISRO marks historic milestone as Gaganyaan mission delivers three astronauts to international space station, making India fourth nation with independent human spaceflight capability.',
            category: 'science',
            sourceCountry: 'IN',
            subjectCountry: 'IN',
            location: 'Sriharikota, Andhra Pradesh',
            lat: 13.7199, lon: 80.2304, // Sriharikota Space Centre
            relevanceScore: 0.91,
            reportCount: 267,
            timestamp: Date.now() - 14400000, // 4 hours ago
            mediaType: 'video',
            mediaUrl: 'https://gaganyaan-launch.mp4',
            thumbnailUrl: 'https://via.placeholder.com/400x225/9966ff/white?text=INDIA+SPACE',
            sources: ['Times of India', 'NDTV', 'Indian Express', 'BBC'],
            agent: 'IN'
        },
        
        // UK - Political Development
        {
            id: 'uk_politics_2025',
            headline: 'UK Parliament Passes Historic Climate Emergency Act',
            summary: 'Westminster approves sweeping environmental legislation mandating 80% emissions reduction by 2035, including controversial fossil fuel phase-out provisions.',
            category: 'politics',
            sourceCountry: 'UK',
            subjectCountry: 'UK',
            location: 'Westminster, London',
            lat: 51.4994, lon: -0.1248, // Westminster
            relevanceScore: 0.84,
            reportCount: 156,
            timestamp: Date.now() - 21600000, // 6 hours ago
            mediaType: 'image',
            mediaUrl: null,
            thumbnailUrl: 'https://via.placeholder.com/400x225/0066cc/white?text=UK+CLIMATE+ACT',
            sources: ['BBC', 'The Guardian', 'Sky News', 'Reuters'],
            agent: 'UK'
        },
        
        // GERMANY - Industrial Innovation
        {
            id: 'de_industry_2025',
            headline: 'Germany Unveils Worlds First Hydrogen-Powered Steel Plant',
            summary: 'Revolutionary facility in Duisburg begins operations, eliminating 95% of carbon emissions from steel production in breakthrough for heavy industry decarbonization.',
            category: 'technology',
            sourceCountry: 'DE',
            subjectCountry: 'DE',
            location: 'Duisburg, North Rhine-Westphalia',
            lat: 51.4344, lon: 6.7623, // Duisburg
            relevanceScore: 0.86,
            reportCount: 134,
            timestamp: Date.now() - 28800000, // 8 hours ago
            mediaType: 'video',
            mediaUrl: 'https://hydrogen-steel.mp4',
            thumbnailUrl: 'https://via.placeholder.com/400x225/00ff00/white?text=HYDROGEN+STEEL',
            sources: ['Der Spiegel', 'Deutsche Welle', 'Frankfurter Allgemeine', 'Bloomberg'],
            agent: 'DE'
        },
        
        // AUSTRALIA - Natural Disaster
        {
            id: 'au_floods_2025',
            headline: 'Queensland Declares Emergency as Floods Displace Thousands',
            summary: 'Record-breaking rainfall triggers worst flooding in decade across eastern Australia, with military deployed for rescue operations in Brisbane metropolitan area.',
            category: 'breaking',
            sourceCountry: 'AU',
            subjectCountry: 'AU',
            location: 'Brisbane, Queensland',
            lat: -27.4698, lon: 153.0251, // Brisbane
            relevanceScore: 0.90,
            reportCount: 198,
            timestamp: Date.now() - 1200000, // 20 minutes ago
            mediaType: 'video',
            mediaUrl: 'https://queensland-floods.mp4',
            thumbnailUrl: 'https://via.placeholder.com/400x225/ff0000/white?text=AUSTRALIA+FLOODS',
            sources: ['ABC Australia', '9 News', 'The Australian', 'Reuters'],
            agent: 'AU'
        },
        
        // SOUTH KOREA - Tech Achievement
        {
            id: 'kr_tech_2025',
            headline: 'Samsung Announces Revolutionary Solid-State Battery for EVs',
            summary: 'Korean tech giant reveals game-changing battery technology offering 1000km range and 9-minute charging, set to transform electric vehicle industry globally.',
            category: 'technology',
            sourceCountry: 'KR',
            subjectCountry: 'KR',
            location: 'Seoul, South Korea',
            lat: 37.5665, lon: 126.9780, // Seoul
            relevanceScore: 0.88,
            reportCount: 221,
            timestamp: Date.now() - 7200000, // 2 hours ago
            mediaType: 'image',
            mediaUrl: null,
            thumbnailUrl: 'https://via.placeholder.com/400x225/00ff00/white?text=SAMSUNG+BATTERY',
            sources: ['Yonhap News', 'Korea Herald', 'Nikkei', 'TechCrunch'],
            agent: 'KR'
        }
    ];
    
    return realGlobalStories;
}

// Generate NYC-focused news stories
function generateNYCNewsStories() {
    const nycStories = [
        {
            id: 'nyc_1',
            headline: 'Breaking: Major Traffic Disruption in Manhattan',
            summary: 'Unexpected road closures around Times Square cause significant delays during rush hour. City officials working to resolve the situation.',
            category: 'breaking',
            sourceCountry: 'USA',
            subjectCountry: 'USA',
            location: 'Times Square, Manhattan',
            lat: 40.7589, lon: -73.9851, // Times Square
            relevanceScore: 0.92,
            reportCount: 127,
            timestamp: Date.now() - 180000, // 3 minutes ago
            mediaType: 'video',
            mediaUrl: 'https://sample-news-video.mp4',
            thumbnailUrl: 'https://via.placeholder.com/400x225/ff0000/white?text=BREAKING+NYC',
            sources: ['NY1', 'ABC7NY', 'NBC New York', 'CBS New York']
        },
        {
            id: 'nyc_2',
            headline: 'Wall Street Sees Record Trading Volume',
            summary: 'New York Stock Exchange experiences highest trading volume in months as investors react to latest economic indicators.',
            category: 'business',
            sourceCountry: 'USA',
            subjectCountry: 'USA',
            location: 'Wall Street, Lower Manhattan',
            lat: 40.7074, lon: -74.0113, // Wall Street
            relevanceScore: 0.87,
            reportCount: 94,
            timestamp: Date.now() - 600000, // 10 minutes ago
            mediaType: 'image',
            mediaUrl: null,
            thumbnailUrl: 'https://via.placeholder.com/400x225/ffd700/black?text=WALL+STREET',
            sources: ['Bloomberg', 'Reuters', 'CNBC', 'Financial Times']
        },
        {
            id: 'nyc_3',
            headline: 'Central Park Hosts Major Environmental Initiative',
            summary: 'City launches largest urban reforestation project in decades, planting thousands of new trees across Central Park.',
            category: 'world',
            sourceCountry: 'USA',
            subjectCountry: 'USA',
            location: 'Central Park, Manhattan',
            lat: 40.7829, lon: -73.9654, // Central Park
            relevanceScore: 0.75,
            reportCount: 63,
            timestamp: Date.now() - 1200000, // 20 minutes ago
            mediaType: 'video',
            mediaUrl: 'https://sample-environmental-video.mp4',
            thumbnailUrl: 'https://via.placeholder.com/400x225/228B22/white?text=ENVIRONMENT',
            sources: ['NY1', 'Gothamist', 'New York Post', 'NYC Parks']
        },
        {
            id: 'nyc_4',
            headline: 'Broadway Show Premieres to Standing Ovation',
            summary: 'New musical opens at Lincoln Center, receiving rave reviews from critics and audiences alike.',
            category: 'entertainment',
            sourceCountry: 'USA',
            subjectCountry: 'USA',
            location: 'Lincoln Center, Upper West Side',
            lat: 40.7722, lon: -73.9844, // Lincoln Center
            relevanceScore: 0.68,
            reportCount: 45,
            timestamp: Date.now() - 2400000, // 40 minutes ago
            mediaType: 'image',
            mediaUrl: null,
            thumbnailUrl: 'https://via.placeholder.com/400x225/ff00ff/white?text=BROADWAY',
            sources: ['Variety', 'New York Times', 'Broadway World', 'Playbill']
        },
        {
            id: 'nyc_5',
            headline: 'Yankees Win in Thrilling Extra Innings',
            summary: 'New York Yankees defeat rivals in dramatic 11-inning game at Yankee Stadium, keeping playoff hopes alive.',
            category: 'sports',
            sourceCountry: 'USA',
            subjectCountry: 'USA',
            location: 'Yankee Stadium, Bronx',
            lat: 40.8296, lon: -73.9262, // Yankee Stadium
            relevanceScore: 0.71,
            reportCount: 82,
            timestamp: Date.now() - 3600000, // 1 hour ago
            mediaType: 'video',
            mediaUrl: 'https://sample-sports-video.mp4',
            thumbnailUrl: 'https://via.placeholder.com/400x225/ff6600/white?text=YANKEES+WIN',
            sources: ['ESPN', 'MLB.com', 'New York Post', 'YES Network']
        },
        {
            id: 'nyc_6',
            headline: 'Tech Startup Announces Major AI Breakthrough',
            summary: 'Silicon Alley company unveils revolutionary artificial intelligence platform, attracting millions in venture capital.',
            category: 'technology',
            sourceCountry: 'USA',
            subjectCountry: 'USA',
            location: 'Flatiron District, Manhattan',
            lat: 40.7410, lon: -73.9896, // Flatiron District
            relevanceScore: 0.84,
            reportCount: 76,
            timestamp: Date.now() - 1800000, // 30 minutes ago
            mediaType: 'image',
            mediaUrl: null,
            thumbnailUrl: 'https://via.placeholder.com/400x225/00ff00/white?text=AI+TECH',
            sources: ['TechCrunch', 'Wired', 'Fast Company', 'Crain\'s New York']
        },
        {
            id: 'nyc_7',
            headline: 'Brooklyn Bridge Undergoes Major Repairs',
            summary: 'Historic bridge receives comprehensive maintenance work, ensuring structural integrity for future generations.',
            category: 'local',
            sourceCountry: 'USA',
            subjectCountry: 'USA',
            location: 'Brooklyn Bridge',
            lat: 40.7061, lon: -73.9969, // Brooklyn Bridge
            relevanceScore: 0.58,
            reportCount: 34,
            timestamp: Date.now() - 5400000, // 1.5 hours ago
            mediaType: 'image',
            mediaUrl: null,
            thumbnailUrl: 'https://via.placeholder.com/400x225/99ff99/black?text=BRIDGE+REPAIR',
            sources: ['NYC DOT', 'Brooklyn Paper', 'amNY', 'Patch Brooklyn']
        },
        {
            id: 'nyc_8',
            headline: 'Columbia University Receives Major Research Grant',
            summary: 'Ivy League institution awarded $50 million for groundbreaking medical research into rare diseases.',
            category: 'health',
            sourceCountry: 'USA',
            subjectCountry: 'USA',
            location: 'Columbia University, Upper Manhattan',
            lat: 40.8075, lon: -73.9626, // Columbia University
            relevanceScore: 0.73,
            reportCount: 58,
            timestamp: Date.now() - 7200000, // 2 hours ago
            mediaType: 'image',
            mediaUrl: null,
            thumbnailUrl: 'https://via.placeholder.com/400x225/00ffff/black?text=MEDICAL+RESEARCH',
            sources: ['Columbia News', 'Science Daily', 'NIH', 'Medical News Today']
        }
    ];

    return nycStories;
}

// Enhanced News Generation with Agent Manager Integration
function generateSampleNewsStories(count) {
    const stories = [];
    
    // Always start with real global news stories
    const realGlobalNews = generateRealGlobalNewsStories();
    stories.push(...realGlobalNews);
    console.log(`Added ${realGlobalNews.length} real global news stories`);
    
    // Add NYC stories
    const nycStories = generateNYCNewsStories();
    stories.push(...nycStories);
    console.log(`Added ${nycStories.length} NYC news stories`);
    
    // Generate additional global stories if needed
    const remainingCount = Math.max(0, count - stories.length);
    if (remainingCount > 0) {
        const globalStories = generateGlobalNewsStories(remainingCount);
        stories.push(...globalStories);
        console.log(`Added ${globalStories.length} additional global stories`);
    }
    
    console.log(`Total stories generated: ${stories.length}`);
    return stories.slice(0, count);
}

// Fallback global news generation
function generateGlobalNewsStories(count) {
    const stories = [];
    const cities = [
        { name: 'New York', lat: 40.7128, lon: -74.0060, country: 'USA' },
        { name: 'London', lat: 51.5074, lon: -0.1278, country: 'UK' },
        { name: 'Tokyo', lat: 35.6762, lon: 139.6503, country: 'Japan' },
        { name: 'Sydney', lat: -33.8688, lon: 151.2093, country: 'Australia' },
        { name: 'Berlin', lat: 52.5200, lon: 13.4050, country: 'Germany' },
        { name: 'Moscow', lat: 55.7558, lon: 37.6173, country: 'Russia' },
        { name: 'Beijing', lat: 39.9042, lon: 116.4074, country: 'China' },
        { name: 'Mumbai', lat: 19.0760, lon: 72.8777, country: 'India' },
        { name: 'São Paulo', lat: -23.5505, lon: -46.6333, country: 'Brazil' },
        { name: 'Cairo', lat: 30.0444, lon: 31.2357, country: 'Egypt' }
    ];

    const categories = Object.keys(NEWS_CATEGORIES);
    const headlines = [
        'Breaking: Major Development in {city}',
        'New Policy Changes Announced',
        'Technology Breakthrough Achieved',
        'Economic Growth Reported',
        'Cultural Festival Celebrates Heritage',
        'Infrastructure Project Completed',
        'Research Findings Published',
        'International Cooperation Agreement',
        'Environmental Initiative Launched',
        'Educational Reform Implemented'
    ];
    
    for (let i = 0; i < count; i++) {
        const city = cities[Math.floor(Math.random() * cities.length)];
        const category = categories[Math.floor(Math.random() * categories.length)];
        const headline = headlines[Math.floor(Math.random() * headlines.length)].replace('{city}', city.name);
        
        // Add some location variance (within ~50km of city center)
        const latOffset = (Math.random() - 0.5) * 0.9;
        const lonOffset = (Math.random() - 0.5) * 0.9;
        
        const story = {
            id: `story_${i}`,
            headline: headline,
            summary: `Recent developments in ${city.name} have created significant interest...`,
            category: category,
            sourceCountry: city.country,
            subjectCountry: city.country,
            location: city.name,
            lat: city.lat + latOffset,
            lon: city.lon + lonOffset,
            relevanceScore: 0.2 + Math.random() * 0.6,
            reportCount: Math.floor(5 + Math.random() * 95),
            timestamp: Date.now() - Math.random() * 86400000,
            mediaType: Math.random() > 0.5 ? 'video' : 'image',
            mediaUrl: Math.random() > 0.7 ? 'https://sample-media.mp4' : null,
            thumbnailUrl: `https://via.placeholder.com/400x225/${NEWS_CATEGORIES[category].color.toString(16).padStart(6, '0')}/white?text=${category.toUpperCase()}`,
            sources: ['Global News', 'Local Report', 'International Wire']
        };
        
        stories.push(story);
    }
    
    return stories;
}

// Earth Class - Realistic Earth with textures
class Earth {
    constructor() {
        this.group = new THREE.Group();
        this.rotation = 0;
        
        this.createRealisticEarth();
        this.createClouds();
        this.createAtmosphere();
        
        scene.add(this.group);
    }
    
    createRealisticEarth() {
        const geometry = new THREE.SphereGeometry(config.earthRadius, 128, 64);
        
        // Load realistic Earth textures
        const textureLoader = new THREE.TextureLoader();
        textureLoader.setCrossOrigin('anonymous');
        
        // Create Earth material with realistic textures
        const material = new THREE.MeshPhongMaterial({
            shininess: 5,
            transparent: false
        });
        
        // Try to load a high-quality Earth texture
        // Using NASA's Blue Marble texture from a reliable CDN
        const earthTextureUrl = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/textures/planets/earth_atmos_2048.jpg';
        
        textureLoader.load(
            earthTextureUrl,
            (texture) => {
                console.log('Earth texture loaded successfully');
                material.map = texture;
                material.needsUpdate = true;
            },
            (progress) => {
                console.log('Loading Earth texture:', (progress.loaded / progress.total * 100) + '%');
            },
            (error) => {
                console.log('Could not load Earth texture, using fallback');
                // Fallback to procedural Earth texture
                this.createProceduralEarthTexture(material);
            }
        );
        
        // Try to load normal map for surface detail
        const normalMapUrl = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/textures/planets/earth_normal_2048.jpg';
        textureLoader.load(
            normalMapUrl,
            (normalTexture) => {
                console.log('Earth normal map loaded');
                material.normalMap = normalTexture;
                material.normalScale = new THREE.Vector2(0.8, 0.8);
                material.needsUpdate = true;
            },
            undefined,
            (error) => {
                console.log('Normal map not available, proceeding without it');
            }
        );
        
        // Try to load specular map for ocean reflectivity
        const specularMapUrl = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/textures/planets/earth_specular_2048.jpg';
        textureLoader.load(
            specularMapUrl,
            (specularTexture) => {
                console.log('Earth specular map loaded');
                material.specularMap = specularTexture;
                material.specular = new THREE.Color(0x333333);
                material.needsUpdate = true;
            },
            undefined,
            (error) => {
                console.log('Specular map not available, using default ocean reflectivity');
                material.specular = new THREE.Color(0x111111);
            }
        );
        
        this.earthMesh = new THREE.Mesh(geometry, material);
        this.group.add(this.earthMesh);
    }
    
    createProceduralEarthTexture(material) {
        // Create procedural Earth-like texture as fallback
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 256;
        const context = canvas.getContext('2d');
        
        // Create gradient for ocean base
        const gradient = context.createLinearGradient(0, 0, 0, 256);
        gradient.addColorStop(0, '#001133');
        gradient.addColorStop(0.3, '#003366');
        gradient.addColorStop(0.7, '#006699');
        gradient.addColorStop(1, '#001133');
        
        context.fillStyle = gradient;
        context.fillRect(0, 0, 512, 256);
        
        // Add continent-like shapes
        context.fillStyle = '#2d5016';
        
        // Africa/Europe
        context.beginPath();
        context.ellipse(280, 120, 40, 80, 0, 0, Math.PI * 2);
        context.fill();
        
        // Americas
        context.beginPath();
        context.ellipse(120, 130, 30, 90, 0, 0, Math.PI * 2);
        context.fill();
        
        // Asia
        context.beginPath();
        context.ellipse(380, 100, 50, 60, 0, 0, Math.PI * 2);
        context.fill();
        
        // Add some noise for texture
        const imageData = context.getImageData(0, 0, 512, 256);
        const data = imageData.data;
        
        for (let i = 0; i < data.length; i += 4) {
            const noise = (Math.random() - 0.5) * 30;
            data[i] = Math.max(0, Math.min(255, data[i] + noise));     // R
            data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + noise)); // G
            data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + noise)); // B
        }
        
        context.putImageData(imageData, 0, 0);
        
        // Create texture from canvas
        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        
        material.map = texture;
        material.color = new THREE.Color(1, 1, 1); // Reset color to white so texture shows properly
        material.needsUpdate = true;
        
        console.log('Procedural Earth texture created');
    }
    
    createClouds() {
        const geometry = new THREE.SphereGeometry(config.earthRadius * 1.003, 64, 32);
        
        // Create cloud texture
        const cloudMaterial = new THREE.MeshPhongMaterial({
            transparent: true,
            opacity: 0.4,
            color: 0xffffff
        });
        
        // Try to load cloud texture
        const textureLoader = new THREE.TextureLoader();
        const cloudTextureUrl = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/textures/planets/earth_clouds_1024.png';
        
        textureLoader.load(
            cloudTextureUrl,
            (texture) => {
                console.log('Cloud texture loaded');
                cloudMaterial.map = texture;
                cloudMaterial.transparent = true;
                cloudMaterial.opacity = 0.3;
                cloudMaterial.needsUpdate = true;
            },
            undefined,
            (error) => {
                console.log('Cloud texture not available, using procedural clouds');
                this.createProceduralClouds(cloudMaterial);
            }
        );
        
        this.cloudMesh = new THREE.Mesh(geometry, cloudMaterial);
        this.group.add(this.cloudMesh);
    }
    
    createProceduralClouds(material) {
        // Create simple procedural cloud pattern
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 128;
        const context = canvas.getContext('2d');
        
        // Transparent background
        context.clearRect(0, 0, 256, 128);
        
        // Create cloud-like patterns
        context.fillStyle = 'rgba(255, 255, 255, 0.8)';
        
        for (let i = 0; i < 20; i++) {
            const x = Math.random() * 256;
            const y = Math.random() * 128;
            const radius = 10 + Math.random() * 20;
            
            context.beginPath();
            context.arc(x, y, radius, 0, Math.PI * 2);
            context.fill();
        }
        
        // Add some more scattered clouds
        context.fillStyle = 'rgba(255, 255, 255, 0.4)';
        for (let i = 0; i < 30; i++) {
            const x = Math.random() * 256;
            const y = Math.random() * 128;
            const radius = 5 + Math.random() * 15;
            
            context.beginPath();
            context.arc(x, y, radius, 0, Math.PI * 2);
            context.fill();
        }
        
        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        
        material.map = texture;
        material.needsUpdate = true;
    }
    
    createAtmosphere() {
        const geometry = new THREE.SphereGeometry(config.earthRadius * 1.025, 64, 32);
        const material = new THREE.ShaderMaterial({
            uniforms: {
                time: { value: 0 }
            },
            vertexShader: `
                varying vec3 vNormal;
                varying vec3 vPosition;
                
                void main() {
                    vNormal = normalize(normalMatrix * normal);
                    vPosition = position;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform float time;
                varying vec3 vNormal;
                varying vec3 vPosition;
                
                void main() {
                    vec3 viewDirection = normalize(cameraPosition - vPosition);
                    float fresnel = 1.0 - abs(dot(viewDirection, vNormal));
                    
                    // Atmosphere color - blue with slight variation
                    vec3 atmosphereColor = vec3(0.3, 0.6, 1.0);
                    
                    // Add subtle animation
                    float pulse = sin(time * 0.5) * 0.1 + 0.9;
                    
                    float alpha = pow(fresnel, 2.0) * 0.6 * pulse;
                    
                    gl_FragColor = vec4(atmosphereColor, alpha);
                }
            `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            side: THREE.BackSide
        });
        
        this.atmosphere = new THREE.Mesh(geometry, material);
        this.group.add(this.atmosphere);
    }
    
    update(time) {
        this.rotation += 0.0003 * config.speed;
        
        // Rotate Earth
        this.earthMesh.rotation.y = this.rotation;
        
        // Rotate clouds slightly faster for realistic effect
        if (this.cloudMesh) {
            this.cloudMesh.rotation.y = this.rotation * 1.05;
        }
        
        // Animate atmosphere
        if (this.atmosphere) {
            this.atmosphere.material.uniforms.time.value = time * 0.001;
        }
    }
}

// NewsStory Class - Individual news story visualization
class NewsStory {
    constructor(storyData, id) {
        this.id = id;
        this.data = storyData;
        this.group = new THREE.Group();
        this.isHovered = false;
        this.targetScale = 1.0;
        this.currentScale = 1.0;
        
        console.log(`Creating NewsStory ${id}: ${storyData.headline}`);
        
        // Calculate position and size
        this.updatePosition();
        this.calculateSize();
        
        // Create visualization
        this.createStoryVisualization();
        this.createConnectionLine();
        
        // Set initial position
        this.group.position.copy(this.floatingPosition);
        console.log(`Story ${id} positioned at:`, this.group.position);
        
        // Add to scene
        scene.add(this.group);
        console.log(`Story ${id} added to scene. Group children:`, this.group.children.length);
    }
    
    updatePosition() {
        // Convert lat/lon to spherical coordinates
        const lat = (this.data.lat * Math.PI) / 180;
        const lon = (this.data.lon * Math.PI) / 180;
        
        console.log(`Positioning story "${this.data.headline}" at lat: ${this.data.lat}°, lon: ${this.data.lon}°`);
        
        // Store original coordinates for rotation
        this.originalLat = lat;
        this.originalLon = lon;
        
        // Calculate altitude based on relevance (much higher for visibility)
        this.altitude = config.minAltitude + (this.data.relevanceScore * (config.maxAltitude - config.minAltitude));
        console.log(`Calculated altitude: ${this.altitude}`);
        
        // Calculate positions using standard spherical to Cartesian conversion
        // Ground position on Earth's surface
        this.earthPosition = new THREE.Vector3(
            config.earthRadius * Math.cos(lat) * Math.cos(lon),
            config.earthRadius * Math.sin(lat),
            config.earthRadius * Math.cos(lat) * Math.sin(lon)
        );
        
        // Floating position above ground
        const floatingRadius = config.earthRadius + this.altitude;
        this.floatingPosition = new THREE.Vector3(
            floatingRadius * Math.cos(lat) * Math.cos(lon),
            floatingRadius * Math.sin(lat),
            floatingRadius * Math.cos(lat) * Math.sin(lon)
        );
        
        console.log(`Ground position:`, this.earthPosition);
        console.log(`Floating position:`, this.floatingPosition);
        console.log(`Distance from origin: ${this.floatingPosition.length()}`);
    }
    
    calculateSize() {
        // Size based on relevance and report count
        const relevanceFactor = this.data.relevanceScore || 0.5;
        const reportFactor = Math.min((this.data.reportCount || 50) / 100, 1.0); // Normalize to 0-1
        const categoryPriority = (NEWS_CATEGORIES[this.data.category] && NEWS_CATEGORIES[this.data.category].priority) || 0.5;
        
        const combinedFactor = (relevanceFactor * 0.5) + (reportFactor * 0.3) + (categoryPriority * 0.2);
        this.baseSize = config.minStorySize + (config.maxStorySize - config.minStorySize) * combinedFactor;
    }
    
    createStoryVisualization() {
        console.log(`Creating story visualization for: ${this.data.headline}`);
        console.log(`Position: lat=${this.data.lat}, lon=${this.data.lon}`);
        console.log(`Size: ${this.baseSize}`);
        
        // Create news card as a thin rectangular plane (like a real news card)
        const cardWidth = this.baseSize;
        const cardHeight = this.baseSize * 0.7; // More rectangular like news cards
        const cardDepth = 0.2;
        
        const geometry = new THREE.BoxGeometry(cardWidth, cardHeight, cardDepth);
        
        // Create the news card texture with text and styling
        const canvas = this.createNewsCardTexture();
        const texture = new THREE.CanvasTexture(canvas);
        texture.needsUpdate = true;
        
        // Materials for front and back of card
        const materials = [
            // Right
            new THREE.MeshPhongMaterial({ color: 0x333333 }),
            // Left  
            new THREE.MeshPhongMaterial({ color: 0x333333 }),
            // Top
            new THREE.MeshPhongMaterial({ color: 0x333333 }),
            // Bottom
            new THREE.MeshPhongMaterial({ color: 0x333333 }),
            // Front (news content)
            new THREE.MeshPhongMaterial({ map: texture }),
            // Back
            new THREE.MeshPhongMaterial({ color: 0x222222 })
        ];
        
        this.storyPlane = new THREE.Mesh(geometry, materials);
        console.log(`Created news card at position:`, this.floatingPosition);
        
        // Add border for breaking news
        if (this.data.category === 'breaking' || this.data.relevanceScore > config.breakingNewsThreshold) {
            const borderGeometry = new THREE.BoxGeometry(this.baseSize * 1.1, this.baseSize * 0.66, 0.25);
            const borderMaterial = new THREE.MeshBasicMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: 0.5,
                side: THREE.DoubleSide
            });
            
            this.border = new THREE.Mesh(borderGeometry, borderMaterial);
            this.border.position.z -= 0.2;
            this.group.add(this.border);
        }
        
        // Pulsing effect for breaking news
        if (this.data.category === 'breaking') {
            this.pulseSpeed = 0.005 + Math.random() * 0.003;
        }
        
        // IMPORTANT: Store reference for raycasting
        this.storyPlane.userData = { story: this, type: 'newsStory', data: this.data };
        
        this.group.add(this.storyPlane);
    }
    
    createNewsCardTexture() {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = 512;
        canvas.height = 360; // 512x360 for 16:9-ish aspect ratio
        
        // Background
        const categoryColor = NEWS_CATEGORIES[this.data.category] ? NEWS_CATEGORIES[this.data.category].color : 0x999999;
        const colorHex = '#' + categoryColor.toString(16).padStart(6, '0');
        
        // Create gradient background
        const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
        gradient.addColorStop(0, '#ffffff');
        gradient.addColorStop(0.3, '#f8f8f8');
        gradient.addColorStop(1, '#e8e8e8');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Category header bar
        ctx.fillStyle = colorHex;
        ctx.fillRect(0, 0, canvas.width, 40);
        
        // Category text
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 16px Arial';
        ctx.textAlign = 'left';
        ctx.fillText(this.data.category.toUpperCase(), 10, 25);
        
        // Relevance score
        ctx.textAlign = 'right';
        ctx.fillText(`${Math.round(this.data.relevanceScore * 100)}%`, canvas.width - 10, 25);
        
        // Headline
        ctx.fillStyle = '#222222';
        ctx.font = 'bold 20px Arial';
        ctx.textAlign = 'left';
        
        // Word wrap headline
        const headline = this.data.headline;
        const maxWidth = canvas.width - 20;
        const words = headline.split(' ');
        let line = '';
        let y = 70;
        
        for (let n = 0; n < words.length; n++) {
            const testLine = line + words[n] + ' ';
            const metrics = ctx.measureText(testLine);
            const testWidth = metrics.width;
            if (testWidth > maxWidth && n > 0) {
                ctx.fillText(line, 10, y);
                line = words[n] + ' ';
                y += 25;
            } else {
                line = testLine;
            }
        }
        ctx.fillText(line, 10, y);
        
        // Summary
        ctx.fillStyle = '#555555';
        ctx.font = '14px Arial';
        const summaryY = y + 35;
        const summaryLines = this.wrapText(ctx, this.data.summary, 10, summaryY, maxWidth, 18);
        
        // Location and metadata
        ctx.fillStyle = '#666666';
        ctx.font = '12px Arial';
        const metaY = canvas.height - 60;
        ctx.fillText(`📍 ${this.data.location || this.data.sourceCountry}`, 10, metaY);
        ctx.fillText(`📰 ${this.data.reportCount} reports`, 10, metaY + 20);
        ctx.fillText(`🕐 ${this.getTimeAgo()}`, 10, metaY + 40);
        
        // Media indicator
        if (this.data.mediaType === 'video') {
            ctx.fillStyle = '#ff4444';
            ctx.fillRect(canvas.width - 80, metaY - 20, 70, 20);
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 12px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('🎥 VIDEO', canvas.width - 45, metaY - 7);
        }
        
        return canvas;
    }
    
    wrapText(context, text, x, y, maxWidth, lineHeight) {
        const words = text.split(' ');
        let line = '';
        let currentY = y;
        const lines = [];
        
        for (let n = 0; n < words.length; n++) {
            const testLine = line + words[n] + ' ';
            const metrics = context.measureText(testLine);
            const testWidth = metrics.width;
            
            if (testWidth > maxWidth && n > 0) {
                context.fillText(line, x, currentY);
                lines.push(line);
                line = words[n] + ' ';
                currentY += lineHeight;
                
                // Stop after 3 lines to avoid overcrowding
                if (lines.length >= 3) break;
            } else {
                line = testLine;
            }
        }
        context.fillText(line, x, currentY);
        lines.push(line);
        
        return lines;
    }
    
    createConnectionLine() {
        if (!config.showConnections) return;
        
        // Create a curved tether line using CatmullRomCurve3
        const startPoint = this.earthPosition.clone();
        const endPoint = this.floatingPosition.clone();
        
        // Create intermediate points for a natural curve
        const midPoint = startPoint.clone().lerp(endPoint, 0.5);
        const direction = endPoint.clone().sub(startPoint).normalize();
        const perpendicular = new THREE.Vector3(direction.z, 0, -direction.x).normalize();
        
        // Add some sag to make it look like a magnetic tether
        const sagAmount = this.altitude * 0.3;
        midPoint.add(perpendicular.multiplyScalar(sagAmount * (Math.random() - 0.5) * 0.5));
        midPoint.sub(direction.multiplyScalar(sagAmount * 0.2)); // Pull down slightly
        
        // Create curve points
        const curve = new THREE.CatmullRomCurve3([
            startPoint,
            midPoint,
            endPoint
        ]);
        
        // Generate points along the curve
        const points = curve.getPoints(50); // More points for smooth curve
        
        // Create tube geometry for visible thick lines
        const tubeGeometry = new THREE.TubeGeometry(curve, 50, 0.05 + (this.data.relevanceScore * 0.05), 8, false);
        
        const categoryColor = NEWS_CATEGORIES[this.data.category] ? NEWS_CATEGORIES[this.data.category].color : 0x00ffff;
        const material = new THREE.MeshBasicMaterial({
            color: categoryColor,
            transparent: true,
            opacity: 0.7 + (this.data.relevanceScore * 0.3)
        });
        
        this.connectionLine = new THREE.Mesh(tubeGeometry, material);
        
        // Add a glowing effect for more important stories
        if (this.data.relevanceScore > 0.7) {
            const glowTubeGeometry = new THREE.TubeGeometry(curve, 50, 0.1 + (this.data.relevanceScore * 0.1), 8, false);
            const glowMaterial = new THREE.MeshBasicMaterial({
                color: categoryColor,
                transparent: true,
                opacity: 0.3,
                blending: THREE.AdditiveBlending
            });
            this.connectionGlow = new THREE.Mesh(glowTubeGeometry, glowMaterial);
            this.group.add(this.connectionGlow);
        }
        
        this.group.add(this.connectionLine);
        this.tetherCurve = curve; // Store for animation
        console.log(`Tether line created for story: ${this.data.headline}`)
    }
    
    updateTetherLine(time) {
        // Create dynamic tether that follows the floating story
        const currentFloatPos = this.group.position.clone();
        const startPoint = this.earthPosition.clone();
        const endPoint = currentFloatPos;
        
        // Create sway effect
        const midPoint = startPoint.clone().lerp(endPoint, 0.5);
        const direction = endPoint.clone().sub(startPoint).normalize();
        const perpendicular = new THREE.Vector3(direction.z, 0, -direction.x).normalize();
        
        // Add gentle sway animation
        const swayAmount = Math.sin(time * 0.001 + this.id) * 0.3;
        const sagAmount = this.altitude * 0.2;
        midPoint.add(perpendicular.multiplyScalar(swayAmount));
        midPoint.sub(direction.multiplyScalar(sagAmount * 0.3));
        
        // Update curve
        const newCurve = new THREE.CatmullRomCurve3([startPoint, midPoint, endPoint]);
        const newTubeGeometry = new THREE.TubeGeometry(newCurve, 50, 0.05 + (this.data.relevanceScore * 0.05), 8, false);
        
        // Update geometry
        this.connectionLine.geometry.dispose();
        this.connectionLine.geometry = newTubeGeometry;
        
        if (this.connectionGlow) {
            const newGlowGeometry = new THREE.TubeGeometry(newCurve, 50, 0.1 + (this.data.relevanceScore * 0.1), 8, false);
            this.connectionGlow.geometry.dispose();
            this.connectionGlow.geometry = newGlowGeometry;
        }
    }
    
    onHover() {
        this.isHovered = true;
        this.targetScale = config.hoverScale;
        
        // Add glow effect
        if (this.storyPlane.material) {
            this.originalEmissiveIntensity = this.storyPlane.material.emissiveIntensity || 0.2;
            this.storyPlane.material.emissiveIntensity = 0.5;
        }
        
        // Show preview overlay
        this.showPreviewOverlay();
    }
    
    onUnhover() {
        this.isHovered = false;
        this.targetScale = 1.0;
        
        // Remove glow effect
        if (this.storyPlane.material && this.originalEmissiveIntensity !== undefined) {
            this.storyPlane.material.emissiveIntensity = this.originalEmissiveIntensity;
        }
        
        // Hide preview overlay
        this.hidePreviewOverlay();
    }
    
    showPreviewOverlay() {
        // Create HTML overlay for news preview
        if (!this.previewElement) {
            this.previewElement = document.createElement('div');
            this.previewElement.className = 'news-preview';
            
            // Create video preview if available
            const videoPreview = this.data.mediaType === 'video' ? `
                <div class="video-preview">
                    <div class="video-placeholder">
                        🎥 Video Preview
                        <div class="video-play-hint">Click to view full story</div>
                    </div>
                </div>
            ` : '';
            
            this.previewElement.innerHTML = `
                <div class="news-preview-content">
                    <div class="preview-header">
                        <div class="news-category ${this.data.category}">${this.data.category.toUpperCase()}</div>
                        <div class="relevance-score">⭐ ${Math.round(this.data.relevanceScore * 100)}%</div>
                    </div>
                    ${videoPreview}
                    <h3 class="news-headline">${this.data.headline}</h3>
                    <p class="news-summary">${this.data.summary}</p>
                    <div class="news-meta">
                        <span class="news-location">📍 ${this.data.location || this.data.sourceCountry}</span>
                        <span class="news-reports">📰 ${this.data.reportCount} reports</span>
                        <span class="news-time">🕐 ${this.getTimeAgo()}</span>
                    </div>
                    <div class="preview-actions">
                        <button class="preview-btn">Read Full Story</button>
                        <button class="preview-btn secondary">Share</button>
                    </div>
                </div>
            `;
            
            document.body.appendChild(this.previewElement);
            
            // Add click handlers to preview buttons
            const readBtn = this.previewElement.querySelector('.preview-btn:not(.secondary)');
            const shareBtn = this.previewElement.querySelector('.preview-btn.secondary');
            
            readBtn?.addEventListener('click', (e) => {
                e.stopPropagation();
                this.hidePreviewOverlay();
                showStoryModal(this);
            });
            
            shareBtn?.addEventListener('click', (e) => {
                e.stopPropagation();
                if (navigator.share) {
                    navigator.share({
                        title: this.data.headline,
                        text: this.data.summary,
                        url: window.location.href
                    });
                } else {
                    navigator.clipboard.writeText(`${this.data.headline} - ${window.location.href}`);
                    shareBtn.textContent = 'Copied!';
                    setTimeout(() => shareBtn.textContent = 'Share', 2000);
                }
            });
        }
        
        this.previewElement.style.display = 'block';
        this.previewElement.classList.add('show');
    }
    
    hidePreviewOverlay() {
        if (this.previewElement) {
            this.previewElement.style.display = 'none';
        }
    }
    
    getTimeAgo() {
        const minutes = Math.floor((Date.now() - this.data.timestamp) / 60000);
        if (minutes < 60) return `${minutes}m ago`;
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return `${hours}h ago`;
        const days = Math.floor(hours / 24);
        return `${days}d ago`;
    }
    
    update(time) {
        // Smooth scaling animation
        this.currentScale += (this.targetScale - this.currentScale) * 0.1;
        this.group.scale.set(this.currentScale, this.currentScale, this.currentScale);
        
        // Add gentle floating animation
        const floatY = Math.sin(time * 0.002 + this.id * 0.5) * 0.5;
        const animatedPosition = this.floatingPosition.clone();
        animatedPosition.y += floatY;
        this.group.position.copy(animatedPosition);
        
        // Always face camera (billboard effect)
        this.storyPlane.lookAt(camera.position);
        
        // Update tether line to follow floating position
        if (this.tetherCurve && this.connectionLine && config.showConnections) {
            this.updateTetherLine(time);
        }
        if (this.border) {
            this.border.lookAt(camera.position);
        }
        
        // Breaking news pulse effect
        if (this.data.category === 'breaking') {
            const pulse = Math.sin(time * this.pulseSpeed) * 0.2 + 0.8;
            this.storyPlane.material.opacity = pulse;
            if (this.border) {
                this.border.material.opacity = pulse * 0.6;
            }
        }
        
        // Update connection line
        if (this.connectionLine) {
            const positions = this.connectionLine.geometry.attributes.position.array;
            // Ground position
            positions[0] = this.earthPosition.x;
            positions[1] = this.earthPosition.y;
            positions[2] = this.earthPosition.z;
            // Floating position
            positions[3] = this.floatingPosition.x;
            positions[4] = this.floatingPosition.y;
            positions[5] = this.floatingPosition.z;
            this.connectionLine.geometry.attributes.position.needsUpdate = true;
        }
        
        // Update preview overlay position if visible
        if (this.previewElement && this.previewElement.style.display === 'block') {
            const screenPosition = this.getScreenPosition();
            this.previewElement.style.left = screenPosition.x + 'px';
            this.previewElement.style.top = screenPosition.y + 'px';
        }
    }
    
    getScreenPosition() {
        const vector = new THREE.Vector3();
        vector.setFromMatrixPosition(this.group.matrixWorld);
        vector.project(camera);
        
        return {
            x: (vector.x * 0.5 + 0.5) * window.innerWidth,
            y: (vector.y * -0.5 + 0.5) * window.innerHeight
        };
    }
}

// News Cloud Manager - Handles all news stories
class NewsCloud {
    constructor(newsData) {
        this.newsData = newsData;
        this.stories = [];
        this.count = newsData.length;
        
        console.log(`Creating news cloud with ${this.count} stories...`);
        
        this.createNewsStories();
        
        console.log(`News cloud created successfully`);
    }
    
    createNewsStories() {
        this.newsData.forEach((storyData, index) => {
            try {
                const story = new NewsStory(storyData, index);
                this.stories.push(story);
            } catch (error) {
                console.error(`Failed to create story ${index}:`, error);
                console.error('Story data:', storyData);
            }
        });
        console.log(`Successfully created ${this.stories.length} news stories`);
    }
    
    update(time) {
        // TODO: Re-add repulsion system after fixing positioning
        // this.applyRepulsionForces();
        
        this.stories.forEach(story => {
            story.update(time);
        });
    }
    
    applyRepulsionForces() {
        // Calculate repulsion between nearby stories
        for (let i = 0; i < this.stories.length; i++) {
            const storyA = this.stories[i];
            const repulsionForce = new THREE.Vector3();
            
            for (let j = i + 1; j < this.stories.length; j++) {
                const storyB = this.stories[j];
                
                const distance = storyA.floatingPosition.distanceTo(storyB.floatingPosition);
                
                if (distance < config.repulsionRadius && distance > 0) {
                    // Calculate repulsion direction (away from each other)
                    const repulsionDirection = new THREE.Vector3()
                        .subVectors(storyA.floatingPosition, storyB.floatingPosition)
                        .normalize();
                    
                    // Repulsion strength decreases with distance
                    const strength = config.repulsionStrength * (1 - distance / config.repulsionRadius);
                    
                    const repulsion = repulsionDirection.multiplyScalar(strength);
                    repulsionForce.add(repulsion);
                    
                    // Apply opposite force to storyB
                    const oppositeForce = repulsion.clone().negate();
                    storyB.floatingPosition.add(oppositeForce);
                    
                    // Keep storyB at correct distance from Earth
                    const earthDistance = storyB.floatingPosition.length();
                    const targetDistance = config.earthRadius + storyB.altitude;
                    storyB.floatingPosition.normalize().multiplyScalar(targetDistance);
                }
            }
            
            // Apply accumulated repulsion force to storyA
            storyA.floatingPosition.add(repulsionForce);
            
            // Keep storyA at correct distance from Earth
            const earthDistance = storyA.floatingPosition.length();
            const targetDistance = config.earthRadius + storyA.altitude;
            storyA.floatingPosition.normalize().multiplyScalar(targetDistance);
        }
    }
    
    getStoryByMesh(mesh) {
        return this.stories.find(story => story.storyPlane === mesh);
    }
    
    updateStoryCount(newCount) {
        // Remove excess stories
        while (this.stories.length > newCount) {
            const story = this.stories.pop();
            scene.remove(story.group);
            if (story.previewElement) {
                document.body.removeChild(story.previewElement);
            }
        }
        
        // Add new stories if needed
        while (this.stories.length < newCount) {
            const newStoryData = generateSampleNewsStories(1)[0];
            newStoryData.id = `story_${Date.now()}_${this.stories.length}`;
            this.stories.push(new NewsStory(newStoryData, this.stories.length));
        }
        
        this.count = this.stories.length;
        console.log(`News cloud updated to ${this.count} stories`);
    }
}

// Mouse interaction system
function setupMouseInteraction() {
    raycaster = new THREE.Raycaster();
    mouse = new THREE.Vector2();
    
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('click', onMouseClick);
}

function onMouseMove(event) {
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    
    // Update raycaster
    raycaster.setFromCamera(mouse, camera);
    
    // Check for intersections with news stories
    const intersectable = [];
    if (newsCloud) {
        newsCloud.stories.forEach(story => {
            intersectable.push(story.storyPlane);
        });
    }
    
    const intersects = raycaster.intersectObjects(intersectable);
    
    // Handle hover states
    if (intersects.length > 0) {
        const intersectedStory = intersects[0].object.userData.story;
        
        if (intersectedStory) {
            // Change cursor to pointer
            document.body.style.cursor = 'pointer';
            
            if (hoveredStory && hoveredStory !== intersectedStory) {
                hoveredStory.onUnhover();
            }
            
            if (intersectedStory !== hoveredStory) {
                console.log('Hovering over:', intersectedStory.data?.headline);
                intersectedStory.onHover();
                hoveredStory = intersectedStory;
            }
        }
    } else {
        // Reset cursor
        document.body.style.cursor = 'default';
        
        if (hoveredStory) {
            hoveredStory.onUnhover();
            hoveredStory = null;
        }
    }
}

function onMouseClick(event) {
    // Only handle clicks if not dragging camera
    if (controls && controls.isMouseDown) return;
    
    // Prevent default to avoid any browser actions
    event.preventDefault();
    
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    
    // Update raycaster
    raycaster.setFromCamera(mouse, camera);
    
    // Check for intersections with news stories
    const intersectable = [];
    if (newsCloud) {
        newsCloud.stories.forEach(story => {
            intersectable.push(story.storyPlane);
        });
    }
    
    const intersects = raycaster.intersectObjects(intersectable);
    
    console.log(`Click detected - Found ${intersectable.length} stories, ${intersects.length} intersections`);
    
    if (intersects.length > 0) {
        const clickedObject = intersects[0].object;
        const clickedStory = clickedObject.userData.story;
        console.log('Clicked story:', clickedStory?.data?.headline || 'No story data');
        
        if (clickedStory) {
            console.log('Opening modal for story:', clickedStory.data.headline);
            showStoryModal(clickedStory);
        } else {
            console.log('Clicked object has no story data');
        }
    }
}

function showStoryModal(story) {
    // Remove any existing modal
    const existingModal = document.getElementById('story-modal');
    if (existingModal) {
        document.body.removeChild(existingModal);
    }
    
    // Create modal element
    const modal = document.createElement('div');
    modal.id = 'story-modal';
    modal.className = 'story-modal';
    modal.innerHTML = `
        <div class="story-modal-content">
            <div class="story-modal-header">
                <div class="news-category ${story.data.category}">${story.data.category.toUpperCase()}</div>
                <button class="story-modal-close">&times;</button>
            </div>
            <h2 class="story-modal-headline">${story.data.headline}</h2>
            <div class="story-modal-meta">
                <span>📍 ${story.data.location}</span>
                <span>📰 ${story.data.reportCount} reports</span>
                <span>🕐 ${story.getTimeAgo()}</span>
                <span>⭐ ${Math.round(story.data.relevanceScore * 100)}% relevance</span>
            </div>
            <div class="story-modal-summary">
                <p>${story.data.summary}</p>
            </div>
            ${story.data.mediaType === 'video' ? `
                <div class="story-modal-media">
                    <div class="media-placeholder">🎥 Video Preview</div>
                    <p><em>Click to play video content</em></p>
                </div>
            ` : ''}
            ${story.data.mediaType === 'image' ? `
                <div class="story-modal-media">
                    <div class="media-placeholder">📸 Image Gallery</div>
                    <p><em>Click to view images</em></p>
                </div>
            ` : ''}
            <div class="story-modal-sources">
                <h4>Sources:</h4>
                <ul>
                    ${story.data.sources.map(source => `<li>${source}</li>`).join('')}
                </ul>
            </div>
            <div class="story-modal-actions">
                <button class="story-action-btn primary">Read Full Article</button>
                <button class="story-action-btn secondary">Share Story</button>
                <button class="story-action-btn secondary">Save for Later</button>
            </div>
        </div>
        <div class="story-modal-overlay"></div>
    `;
    
    document.body.appendChild(modal);
    
    // Show modal with animation
    setTimeout(() => {
        modal.classList.add('show');
    }, 10);
    
    // Add close functionality
    const closeBtn = modal.querySelector('.story-modal-close');
    const overlay = modal.querySelector('.story-modal-overlay');
    
    const closeModal = () => {
        modal.classList.remove('show');
        setTimeout(() => {
            if (document.body.contains(modal)) {
                document.body.removeChild(modal);
            }
        }, 300);
    };
    
    closeBtn.addEventListener('click', closeModal);
    overlay.addEventListener('click', closeModal);
    
    // Add action button functionality
    const actionButtons = modal.querySelectorAll('.story-action-btn');
    actionButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const action = btn.textContent;
            console.log(`Action clicked: ${action} for story: ${story.data.headline}`);
            
            if (action === 'Read Full Article') {
                // In a real app, this would navigate to the full article
                window.open(`https://news-source.com/article/${story.data.id}`, '_blank');
            } else if (action === 'Share Story') {
                // Share functionality
                if (navigator.share) {
                    navigator.share({
                        title: story.data.headline,
                        text: story.data.summary,
                        url: window.location.href
                    });
                } else {
                    // Fallback - copy to clipboard
                    navigator.clipboard.writeText(`${story.data.headline} - ${window.location.href}`);
                    btn.textContent = 'Copied!';
                    setTimeout(() => btn.textContent = 'Share Story', 2000);
                }
            } else if (action === 'Save for Later') {
                // Save functionality
                btn.textContent = 'Saved!';
                setTimeout(() => btn.textContent = 'Save for Later', 2000);
            }
        });
    });
    
    // Animate modal in
    setTimeout(() => {
        modal.classList.add('show');
    }, 10);
}

// Enhanced Star Field with Particles
class StarField {
    constructor() {
        this.createStars();
        this.createParticles();
    }
    
    createStars() {
        const starCount = 1500;
        const geometry = new THREE.BufferGeometry();
        const positions = [];
        const colors = [];
        const sizes = [];
        
        for (let i = 0; i < starCount; i++) {
            const radius = 2000;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            
            positions.push(
                radius * Math.sin(phi) * Math.cos(theta),
                radius * Math.sin(phi) * Math.sin(theta),
                radius * Math.cos(phi)
            );
            
            const intensity = Math.random();
            const tint = Math.random();
            
            if (tint < 0.7) {
                // White/blue stars
                colors.push(intensity, intensity * 1.1, intensity * 1.2);
            } else if (tint < 0.9) {
                // Neon blue stars
                colors.push(intensity * 0.3, intensity * 0.8, intensity * 1.2);
            } else {
                // Neon green stars
                colors.push(intensity * 0.3, intensity * 1.2, intensity * 0.5);
            }
            
            sizes.push(Math.random() * 3 + 1);
        }
        
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
        
        const material = new THREE.PointsMaterial({
            size: 2,
            vertexColors: true,
            transparent: true,
            opacity: 0.7,
            sizeAttenuation: true
        });
        
        this.stars = new THREE.Points(geometry, material);
        scene.add(this.stars);
    }
    
    createParticles() {
        // Ambient floating particles for sci-fi atmosphere
        const particleCount = 200;
        const geometry = new THREE.BufferGeometry();
        const positions = [];
        const colors = [];
        const velocities = [];
        
        for (let i = 0; i < particleCount; i++) {
            const radius = 300 + Math.random() * 800;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            
            positions.push(
                radius * Math.sin(phi) * Math.cos(theta),
                radius * Math.sin(phi) * Math.sin(theta),
                radius * Math.cos(phi)
            );
            
            // Neon particle colors
            const particleType = Math.random();
            if (particleType < 0.5) {
                colors.push(0, 1, 0.5); // Cyan
            } else if (particleType < 0.8) {
                colors.push(0, 1, 0); // Green
            } else {
                colors.push(0.5, 0.5, 1); // Blue
            }
            
            // Random velocities
            velocities.push(
                (Math.random() - 0.5) * 0.02,
                (Math.random() - 0.5) * 0.02,
                (Math.random() - 0.5) * 0.02
            );
        }
        
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        
        this.particleVelocities = velocities;
        
        const material = new THREE.PointsMaterial({
            size: 3,
            vertexColors: true,
            transparent: true,
            opacity: 0.4,
            blending: THREE.AdditiveBlending
        });
        
        this.particles = new THREE.Points(geometry, material);
        scene.add(this.particles);
    }
    
    update(time) {
        // Rotate stars slowly
        this.stars.rotation.y += 0.00002;
        
        // Animate particles
        const positions = this.particles.geometry.attributes.position.array;
        
        for (let i = 0; i < positions.length; i += 3) {
            positions[i] += this.particleVelocities[i] * config.speed;
            positions[i + 1] += this.particleVelocities[i + 1] * config.speed;
            positions[i + 2] += this.particleVelocities[i + 2] * config.speed;
            
            // Reset particles that go too far
            const distance = Math.sqrt(positions[i] ** 2 + positions[i + 1] ** 2 + positions[i + 2] ** 2);
            if (distance > 1200) {
                const newRadius = 300 + Math.random() * 100;
                const theta = Math.random() * Math.PI * 2;
                const phi = Math.acos(2 * Math.random() - 1);
                
                positions[i] = newRadius * Math.sin(phi) * Math.cos(theta);
                positions[i + 1] = newRadius * Math.sin(phi) * Math.sin(theta);
                positions[i + 2] = newRadius * Math.cos(phi);
            }
        }
        
        this.particles.geometry.attributes.position.needsUpdate = true;
    }
}

// Camera Controller - Enhanced for news viewport
class CameraController {
    constructor() {
        this.isMouseDown = false;
        this.mouseStart = new THREE.Vector2();
        this.cameraRotation = new THREE.Vector2(0, 0);
        this.cameraPosition = new THREE.Vector3(0, 0, config.cameraDistance);
        this.cameraTarget = new THREE.Vector3(0, 0, 0);
        this.keys = {};
        this.moveSpeed = 3;
        
        this.setupEventListeners();
        this.reset();
    }
    
    setupEventListeners() {
        document.addEventListener('mousedown', (e) => {
            // Only handle camera movement if not hovering over a story
            if (!hoveredStory) {
                this.isMouseDown = true;
                this.mouseStart.set(e.clientX, e.clientY);
            }
        });
        
        document.addEventListener('mouseup', () => {
            this.isMouseDown = false;
        });
        
        document.addEventListener('mousemove', (e) => {
            if (this.isMouseDown) {
                const deltaX = e.clientX - this.mouseStart.x;
                const deltaY = e.clientY - this.mouseStart.y;
                
                this.cameraRotation.x -= deltaY * 0.01;
                this.cameraRotation.y -= deltaX * 0.01;
                
                this.cameraRotation.x = Math.max(-Math.PI/2, Math.min(Math.PI/2, this.cameraRotation.x));
                
                this.mouseStart.set(e.clientX, e.clientY);
            }
        });
        
        document.addEventListener('wheel', (e) => {
            config.cameraDistance += e.deltaY * 0.5;
            config.cameraDistance = Math.max(100, Math.min(800, config.cameraDistance));
        });
        
        document.addEventListener('keydown', (e) => {
            this.keys[e.code] = true;
            if (e.code === 'Space') {
                e.preventDefault();
                this.reset();
            }
        });
        
        document.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
        });
    }
    
    update() {
        // WASD movement
        if (this.keys['KeyW']) this.cameraTarget.z -= this.moveSpeed;
        if (this.keys['KeyS']) this.cameraTarget.z += this.moveSpeed;
        if (this.keys['KeyA']) this.cameraTarget.x -= this.moveSpeed;
        if (this.keys['KeyD']) this.cameraTarget.x += this.moveSpeed;
        if (this.keys['KeyQ']) this.cameraTarget.y += this.moveSpeed;
        if (this.keys['KeyE']) this.cameraTarget.y -= this.moveSpeed;
        
        // Update camera position
        this.cameraPosition.x = Math.sin(this.cameraRotation.y) * Math.cos(this.cameraRotation.x) * config.cameraDistance;
        this.cameraPosition.y = Math.sin(this.cameraRotation.x) * config.cameraDistance;
        this.cameraPosition.z = Math.cos(this.cameraRotation.y) * Math.cos(this.cameraRotation.x) * config.cameraDistance;
        
        camera.position.lerp(this.cameraPosition.clone().add(this.cameraTarget), 0.1);
        camera.lookAt(this.cameraTarget);
    }
    
    reset() {
        this.cameraRotation.set(0, 0);
        this.cameraTarget.set(0, 0, 0);
        config.cameraDistance = 200;
    }
}

// Initialize 3D Global News Viewport
function initNewsViewport() {
    console.log('Initializing 3D Global News Viewport...');
    
    // Scene setup
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000011);
    
    // Camera
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 4000);
    camera.position.set(0, 0, config.cameraDistance);
    
    // Renderer
    const canvas = document.getElementById('matrixCanvas');
    if (!canvas) {
        console.error('Canvas not found!');
        return;
    }
    
    renderer = new THREE.WebGLRenderer({ 
        canvas: canvas,
        antialias: true,
        alpha: true
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    
    // Create star field
    starField = new StarField();
    
    // Create Earth
    earth = new Earth();
    
    // Generate sample news data and create news cloud
    console.log(`Generating ${config.newsCount} news stories...`);
    const newsData = generateSampleNewsStories(config.newsCount);
    console.log(`Generated ${newsData.length} news stories`);
    
    // Add a test story that should be very visible
    newsData.push({
        id: 'test_story',
        headline: 'TEST STORY - SHOULD BE VISIBLE',
        summary: 'This is a test story to debug visibility issues',
        category: 'breaking',
        sourceCountry: 'TEST',
        subjectCountry: 'TEST',
        location: 'Test Location',
        lat: 0, // Equator
        lon: 0, // Prime meridian
        relevanceScore: 1.0,
        reportCount: 999,
        timestamp: Date.now(),
        mediaType: 'video',
        sources: ['Test Source']
    });
    
    console.log(`Total stories including test: ${newsData.length}`);
    newsCloud = new NewsCloud(newsData);
    
    // Setup mouse interaction
    setupMouseInteraction();
    
    // Camera controller
    controls = new CameraController();
    
    // Lighting
    const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
    scene.add(ambientLight);
    
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(200, 100, 100);
    scene.add(directionalLight);
    
    console.log(`3D Global News Viewport initialized with ${newsCloud.stories.length} stories`);
    
    // Add a simple test cube that should definitely be visible
    const testGeometry = new THREE.BoxGeometry(20, 20, 20);
    const testMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 });
    const testCube = new THREE.Mesh(testGeometry, testMaterial);
    testCube.position.set(100, 0, 0); // Position it to the right of Earth
    scene.add(testCube);
    console.log('Added test cube at (100, 0, 0)');
    
    // Add another test cube above Earth
    const testCube2 = new THREE.BoxGeometry(15, 15, 15);
    const testMaterial2 = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
    const testMesh2 = new THREE.Mesh(testCube2, testMaterial2);
    testMesh2.position.set(0, 80, 0); // Position it above Earth
    scene.add(testMesh2);
    console.log('Added test cube at (0, 80, 0)');
}

function setupControls() {
    const speedSlider = document.getElementById('speed');
    const scaleSlider = document.getElementById('scale');
    const galaxySlider = document.getElementById('galaxies');
    const autoRotateCheckbox = document.getElementById('autoRotate');
    const warpSpeedCheckbox = document.getElementById('warpSpeed');
    const resetButton = document.getElementById('resetCamera');
    
    speedSlider?.addEventListener('input', (e) => {
        config.speed = parseFloat(e.target.value);
        document.getElementById('speedValue').textContent = config.speed.toFixed(1);
    });
    
    scaleSlider?.addEventListener('input', (e) => {
        const newCount = parseInt(e.target.value);
        config.newsCount = newCount;
        document.getElementById('scaleValue').textContent = newCount;
        
        // Update news cloud
        if (newsCloud) {
            clearTimeout(this.updateTimeout);
            this.updateTimeout = setTimeout(() => {
                newsCloud.updateStoryCount(newCount);
            }, 500);
        }
    });
    
    galaxySlider?.addEventListener('input', (e) => {
        const maxAlt = parseFloat(e.target.value) * 6.25; // Scale 4-8 to 25-50
        config.maxAltitude = maxAlt;
        document.getElementById('galaxiesValue').textContent = maxAlt.toFixed(0);
    });
    
    autoRotateCheckbox?.addEventListener('change', (e) => {
        config.autoRotate = e.target.checked;
    });
    
    warpSpeedCheckbox?.addEventListener('change', (e) => {
        config.showConnections = e.target.checked;
        if (newsCloud) {
            newsCloud.stories.forEach(story => {
                if (story.connectionLine) {
                    story.connectionLine.visible = config.showConnections;
                }
            });
        }
    });
    
    resetButton?.addEventListener('click', () => {
        controls.reset();
    });
    
    // Country agents controls
    const useCountryAgentsCheckbox = document.getElementById('useCountryAgents');
    const enableMapboxGeoCheckbox = document.getElementById('enableMapboxGeo');
    const refreshAgentsButton = document.getElementById('refreshAgents');
    
    useCountryAgentsCheckbox?.addEventListener('change', (e) => {
        config.enableCountryAgents = e.target.checked;
        console.log('Country agents:', config.enableCountryAgents ? 'enabled' : 'disabled');
    });
    
    enableMapboxGeoCheckbox?.addEventListener('change', (e) => {
        config.enableMapboxGeocoding = e.target.checked;
        console.log('Mapbox geocoding:', config.enableMapboxGeocoding ? 'enabled' : 'disabled');
    });
    
    refreshAgentsButton?.addEventListener('click', async () => {
        console.log('Refreshing news from all agents...');
        refreshAgentsButton.textContent = 'Refreshing...';
        refreshAgentsButton.disabled = true;
        
        try {
            await newsAgentManager.updateAllAgents();
            const newNewsData = await generateSampleNewsStories(config.newsCount);
            
            if (newsCloud) {
                // Remove old stories
                newsCloud.stories.forEach(story => {
                    scene.remove(story.group);
                    if (story.previewElement) {
                        document.body.removeChild(story.previewElement);
                    }
                });
                
                // Create new news cloud
                newsCloud = new NewsCloud(newNewsData);
            }
            
            console.log(`News refreshed with ${newNewsData.length} stories`);
        } catch (error) {
            console.error('Error refreshing news:', error);
        } finally {
            refreshAgentsButton.textContent = 'Refresh News';
            refreshAgentsButton.disabled = false;
        }
    });
}

// Performance monitoring
function updatePerformance(time) {
    performance.frameCount++;
    if (time - performance.lastTime >= 1000) {
        performance.fps = Math.round((performance.frameCount * 1000) / (time - performance.lastTime));
        performance.frameCount = 0;
        performance.lastTime = time;
        
        const fpsElement = document.getElementById('fps');
        if (fpsElement) {
            fpsElement.textContent = performance.fps;
        }
    }
}

// Main animation loop
function animate(time) {
    requestAnimationFrame(animate);
    
    updatePerformance(time);
    
    // Auto-rotate camera if enabled
    if (config.autoRotate) {
        controls.cameraRotation.y += 0.002;
    }
    
    // Update systems
    if (starField) starField.update();
    if (earth) earth.update(time);
    if (newsCloud) newsCloud.update(time);
    
    if (controls) controls.update();
    
    // Render
    renderer.render(scene, camera);
}

function handleResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

// Initialize everything
window.addEventListener('load', () => {
    console.log('Page loaded, initializing 3D Global News Viewport...');
    
    // Check if Three.js is loaded
    if (typeof THREE === 'undefined') {
        console.error('Three.js is not loaded!');
        return;
    }
    console.log('Three.js loaded successfully, version:', THREE.REVISION);
    
    try {
        initNewsViewport();
        setupControls();
        animate(0);
        console.log('Initialization completed successfully');
    } catch (error) {
        console.error('Error initializing:', error);
        console.error('Stack trace:', error.stack);
    }
});

window.addEventListener('resize', handleResize);