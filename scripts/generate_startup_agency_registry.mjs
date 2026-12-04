#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const GREENHOUSE_SLUGS = [
  // Tech, SaaS, AI & Fintech Startups
  'razorpay', 'cred', 'meesho', 'stripe', 'figma', 'airbnb', 'coinbase', 'databricks',
  'postman', 'browserstack', 'chargebee', 'atlan', 'clevertap', 'moengage', 'druva',
  'rubrik', 'gitlab', 'canonical', 'automattic', 'elastic', 'hashicorp', 'datadog',
  'cloudflare', 'twilio', 'okta', 'dropbox', 'pinterest', 'reddit', 'discord', 'duolingo',
  'groww', 'zepto', 'swiggy', 'zomato', 'phonepe', 'nykaa', 'urbancompany', 'lenskart',
  'cars24', 'spinny', 'acko', 'slice', 'jupiter', 'niyo', 'smallcase', 'zerodha',
  'khatabook', 'setu', 'juspay', 'cashfree', 'paytm', 'pinelabs', 'bharatpe', 'navi',
  'policybazaar', 'paisabazaar', 'cardekho', 'magicbricks', 'nobroker', 'livspace',
  'pristyncare', 'pharmeasy', '1mg', 'cultfit', 'curefit', 'healthifyme', 'innovaccer',
  'mindtickle', 'zenoti', 'icertis', 'leadsquared', 'whatfix', 'gupshup', 'yellowai',
  'haptik', 'uniphore', 'observai', 'sprinklr', 'freshworks', 'zoho', 'keka', 'darwinbox',
  'amplitude', 'mixpanel', 'segment', 'fivetran', 'dbt', 'airbyte', 'dagster', 'prefect',
  'astronomer', 'hex', 'mode', 'sigma', 'thoughtspot', 'starburst', 'clickhouse', 'pinecone',
  'weaviate', 'qdrant', 'cohere', 'huggingface', 'scaleai', 'snorkel', 'weightsandbiases',
  'comet', 'labelbox', 'arize', 'trulens', 'langchain', 'llamaindex', 'modal', 'togetherai',
  'fireworks', 'anyscale', 'runpod', 'replicate', 'stabilityai', 'midjourney', 'runwayml',
  'descript', 'elevenlabs', 'synthesia', 'heygen', 'jasper', 'copyai', 'grammarly', 'notion',
  'coda', 'clickup', 'asana', 'monday', 'linear', 'height', 'shortcut', 'loom', 'calendly',
  'typeform', 'tally', 'webflow', 'framer', 'bubble', 'flutterflow', 'retool', 'appsmith',
  'tooljet', 'superblocks', 'airplane', 'vercel', 'netlify', 'render', 'flyio', 'railway',
  'supabase', 'planetscale', 'neon', 'turso', 'upstash', 'convex', 'clerk', 'stytch',
  'workos', 'descope', 'snyk', 'wiz', 'lacework', 'orca', 'crowdstrike', 'sentinelone',
  'zscaler', 'netskope', 'tailscale', 'ngrok', 'launchdarkly', 'split', 'statsig', 'eppo',
  'posthog', 'june', 'sentry', 'logrocket', 'datadog', 'honeycomb', 'chronosphere', 'grafana',
  'pagerduty', 'incidentio', 'rootly', 'firehydrant', 'checkly', 'betterstack', 'axiom',
  'chime', 'brex', 'ramp', 'mercury', 'carta', 'pulley', 'angellist', 'deel', 'rippling',
  'gusto', 'justworks', 'lattice', 'cultureamp', '15five', 'leapsome', 'deel', 'oyster',
  'remote', 'papaya', 'velocityglobal', 'wise', 'revolut', 'monzo', 'starling', 'n26',
  'klarna', 'affirm', 'marqeta', 'plaid', 'stripe', 'adyen', 'checkout', 'mollie',
  'airwallex', 'nium', 'rapyd', 'dlocal', 'flutterwave', 'paystack', 'chipper', 'kuda',
  // Law, Policy, Healthcare, Design, Climate & Media on Greenhouse
  'clio', 'ironclad', 'harvey', 'casetext', 'spellbook', 'luminance', 'kirasystems', 'everlaw',
  'relativity', 'discevery', 'axinn', 'oscarhealth', 'cloverhealth', 'devoted', 'cityblock',
  'mavenclinic', 'ro', 'hims', 'nurx', 'headspace', 'calm', 'modernhealth', 'lyrahealth',
  'springhealth', 'ginger', 'talkspace', 'teladoc', 'amwell', 'doximity', 'veeva', 'benchling',
  'recursion', 'insitro', 'ginkgo', 'zymergen', 'tempus', 'flatiron', 'foundationmedicine',
  'grail', 'guardant', 'natera', 'invitae', '23andme', 'color', 'helix', 'watershed',
  'persefoni', 'patch', 'charmindustrial', 'climeworks', 'carboncure', 'formenergy', 'redwood',
  'northvolt', 'rivian', 'lucid', 'aurora', 'waymo', 'cruise', 'zoox', 'nuro', 'zipline',
  'anduril', 'shieldai', 'skydio', 'palantir', 'planet', 'spire', 'rocketlab', 'relativityspace',
  'khanacademy', 'coursera', 'udemy', 'masterclass', 'quizlet', 'chegg', 'outschool', 'lambda',
  'nytimes', 'washingtonpost', 'theatlantic', 'axios', 'politico', 'voxmedia', 'substack',
  'medium', 'ghost', 'patreon', 'gumroad', 'kajabi', 'teachable', 'thinkific', 'podia',
  'ideo', 'frogdesign', 'pentagram', 'ustwo', 'metalab', 'fantasmo', 'hugeinc', 'workandco',
  'instrument', 'basicagency', 'redantler', 'ginlane', 'pattern', 'bain', 'bcg', 'mckinsey',
  'oliverwyman', 'lek', 'alvarezandmarsal', 'fticonsulting', 'kroll', 'boozallen', 'slalom',
  'thoughtworks', 'epam', 'globant', 'endava', 'nagarro', 'persistent', 'ltimindtree',
];

const LEVER_SLUGS = [
  'lever', 'netflix', 'palantir', 'plaid', 'ramp', 'rippling', 'brex', 'gusto',
  'webflow', 'retool', 'airtable', 'miro', 'loom', 'coursera', 'udemy', 'spotify',
  'upwork', 'fiverr', 'toptal', 'andela', 'deel', 'remote', 'oyster', 'kraken',
  'binance', 'gemini', 'ripple', 'chainalysis', 'alchemy', 'infura', 'consensys', 'polygon',
  'solana', 'avalanche', 'uniswap', 'opensea', 'dydx', 'aave', 'compound', 'makerdao',
  'circle', 'paxos', 'fireblocks', 'anchorage', 'bitgo', 'ledger', 'trezor', 'phantom',
  'metamask', 'rainbow', 'zerion', 'zapper', 'dune', 'nansen', 'messari', 'theblock',
  'coindesk', 'decrypt', 'cointelegraph', 'binanceus', 'okx', 'bybit', 'kucoin', 'gateio',
  'wework', 'selina', 'sonder', 'avantstay', 'vacasa', 'evolve', 'guesty', 'hostaway',
  'toast', 'square', 'clover', 'lightspeed', 'shopify', 'bigcommerce', 'woocommerce', 'magento',
  'klaviyo', 'attentive', 'postscript', 'yotpo', 'gorgias', 'zendesk', 'intercom', 'drift',
  'hubspot', 'salesforce', 'marketo', 'pardot', 'braze', 'iterable', 'customerio', 'onesignal',
  'sendgrid', 'mailgun', 'postmark', 'sparkpost', 'twilio', 'vonage', 'messagebird', 'sinch',
  'agora', 'daily', 'livekit', 'mux', 'cloudflare', 'fastly', 'akamai', 'bunny',
  'cloudinary', 'imgix', 'uploadcare', 'filestack', 'transloadit', 'algolia', 'typesense',
  'meilisearch', 'elasticsearch', 'pinecone', 'zilliz', 'milvus', 'chroma', 'weaviate',
  // Agencies, Legal, Healthcare, Consulting on Lever
  'vaynermedia', 'garyvee', 'ogilvy', 'edelman', 'webershandwick', 'fleishmanhillard',
  'ketchum', 'bcw', 'havas', 'publicis', 'dentsu', 'wpp', 'omnicom', 'interpublic',
  'accenture', 'deloitte', 'pwc', 'ey', 'kpmg', 'grantthornton', 'bdo', 'rsm',
  'bakerhughes', 'schlumberger', 'halliburton', 'ge', 'siemens', 'schneider', 'abb',
  'legalzoom', 'rocketlawyer', 'atrium', 'carta', 'clerky', 'stripe-atlas', 'firstbase',
  'doola', 'zenbusiness', 'incfile', 'northwest', 'trademarkia', 'legalshield', 'avvo',
  'justia', 'findlaw', 'lexisnexis', 'thomsonreuters', 'wolterskluwer', 'bloomberglaw',
  'oscar', 'forward', 'onemedical', 'carbonhealth', 'parsleyhealth', 'tias', 'summerhealth',
  'equip', 'charliehealth', 'headway', 'alma', 'growtherapy', 'sondermind', 'cerebral',
  'brightside', 'done', 'ahead', 'mindbloom', 'nue', 'fieldtrip', 'compasspathways',
  'atai', 'beckley', 'maps', 'uprise', 'modern', 'maven', 'carrot', 'progyny',
  'kindbody', 'extendfertility', 'storkclub', 'cleobaby', 'poppyseed', 'mahmee',
  'canva', 'figma', 'sketch', 'invision', 'zeplin', 'abstract', 'marvel', 'protopie',
  'principle', 'origami', 'rive', 'lottiefiles', 'spline', 'blender', 'unity', 'unreal',
  'roblox', 'epicgames', 'riotgames', 'blizzard', 'activision', 'ea', 'ubisoft', 'zynga',
  'scopely', 'niantic', 'supercell', 'king', 'playrix', 'rovio', 'miniclip', 'voodoo',
  'dream11', 'mpl', 'games24x7', 'nazara', 'winzo', 'zupee', 'a23', 'jungleerummy',
  'headout', 'klook', 'getyourguide', 'viator', 'tripadvisor', 'expedia', 'booking', 'makemytrip',
  'goibibo', 'cleartrip', 'yatra', 'ixigo', 'easemytrip', 'redbus', 'abhibus', 'rapido',
  'ola', 'uber', 'lyft', 'grab', 'gojek', 'careem', 'bolt', 'freenow',
  'blablacar', 'flixbus', 'omio', 'rome2rio', 'skyscanner', 'kayak', 'hopper', 'kiwi',
];

const ASHBY_SLUGS = [
  'linear', 'vercel', 'replit', 'perplexity', 'openai', 'anthropic', 'cursor',
  'supabase', 'posthog', 'raycast', 'dub', 'cal', 'resend', 'ashby',
  'ramp', 'vanta', 'drata', 'secureframe', 'thoropass', 'laika', 'sprinto',
  'loom', 'descript', 'notion', 'coda', 'craft', 'obsidian', 'roamresearch', 'mem',
  'reflect', 'tana', 'capacities', 'logseq', 'anytype', 'heptabase', 'scrintal',
  'mercury', 'brex', 'arc', 'rho', 'puzzle', 'fondo', 'pilot', 'bench', 'kruze',
  'zamp', 'anrok', 'sphere', 'numeral', 'kintsugi', 'camp', 'rillet', 'sequence',
  'causal', 'mosaic', 'pigment', 'runway', 'pave', 'assemble', 'carta', 'angellist',
  'sydecar', 'assure', 'allocations', 'decilehub', 'pulley', 'eqvista', 'captable',
  'modal', 'baseten', 'replicate', 'banana', 'cerebrium', 'beam', 'mystic', 'fal',
  'together', 'fireworks', 'groq', 'sambanova', 'cerebras', 'tenstorrent', 'etched',
  'matx', 'rain', 'extropic', 'modular', 'mojo', 'triton', 'vllm', 'ollama',
  'lmstudio', 'jan', 'openrouter', 'portkey', 'helicone', 'langfuse', 'langsmith',
  'braintrust', 'humanloop', 'vellum', 'promptlayer', 'agenta', 'phoenix', 'arize',
  'galileo', 'patronus', 'lakera', 'protectai', 'robustintelligence', 'hiddenlayer',
  'calypsoai', 'arthur', 'fiddler', 'whylabs', 'mona', 'superwise', 'evidently',
  'giskard', 'kolena', 'scale', 'surge', 'turing', 'mercor', 'micro1', 'alignerr',
  'outlier', 'remotasks', 'appen', 'telus', 'welocalize', 'lionbridge', 'transperfect',
  'elevenlabs', 'cartesia', 'deepgram', 'assemblyai', 'gladia', 'speechmatics', 'rev',
  'soniox', 'playht', 'murf', 'wellsaid', 'resemble', 'descript', 'cleanvoice',
  'riverside', 'squadcast', 'zencastr', 'podcastle', 'spotify', 'anchor', 'acast',
  'megaphone', 'transistor', 'buzzsprout', 'captivate', 'libsyn', 'simplecast',
];

const WORKABLE_AGENCIES_AND_STARTUPS = [
  'toptal', 'bairesdev', 'andela', 'x-team', 'crossover', 'turing', 'lemon-io', 'gun-io',
  'arc-dev', 'flexiple', 'remote', 'deel', 'oyster', 'we-are-social', 'ogilvy', 'monks',
  'mediamonks', 'mightyhive', 'jellyfish', 'dept', 'deptagency', 'akqa', 'rga', 'droga5',
  'wiedenkennedy', 'bbdo', 'ddb', 'tbwa', 'leo-burnett', 'saatchi', 'grey', 'mccann',
  'mullenlowe', 'fck', 'publicis-sapient', 'razorfish', 'digitas', 'valtech', 'kinandcarta',
  'ustwo', 'ideo', 'frog', 'fjord', 'eleks', 'n-ix', 'softserve', 'luxoft', 'ciklum',
  'intellias', 'sigma-software', 'infopulse', 'miratech', 'dataart', 'grid-dynamics',
  'lohika', 'altran', 'capgemini', 'atos', 'sopra-steria', 'cgi', 'tcs', 'infosys',
  'wipro', 'hcl', 'techmahindra', 'mphasis', 'persistent', 'cyient', 'zensar', 'birlasoft',
  'sonata', 'happiestminds', 'coforge', 'kpit', 'tataelxsi', 'ltts', 'quest-global',
  'sasken', 'einfochips', 'calsoft', 'cuelogic', 'harbinger', 'josh-software', 'mindstix',
  'talentica', 'synerzip', 'tudip', 'mobisoft', 'konstant', 'hyperlink', 'indianic',
  'radixweb', 'tatvasoft', 'bacancy', 'simform', 'mindinventory', 'peerbits', 'spaceo',
  'appinventiv', 'techugo', 'rippler', 'sparxit', 'clavax', 'agicent', 'mobulous',
  'orangemantra', 'classicinformatics', 'netsolutions', 'seasiainfotech', 'trignodev',
  'webkul', 'cedcommerce', 'magecomp', 'meetanshi', 'auriga', 'q3tech', 'kellton',
  'daffodil', 'to-the-new', 'ttndigital', 'nagarro', '3pillarglobal', 'globallogic',
  'xebia', 'knoldus', 'nash-tech', 'equal-experts', 'thoughtworks', 'pivotal', 'slalom',
  'pariveda', 'west-monroe', 'point-b', 'protiviti', 'fti-consulting', 'huron', 'navigant',
  'alixpartners', 'l-e-k', 'parthenon', 'strategy-and', 'kearney', 'roland-berger',
  'oliver-wyman', 'zs-associates', 'simon-kucher', 'cornerstone', 'analysis-group',
  'nera', 'brattle', 'charles-river', 'bates-white', 'compass-lexecon',
  'khaitan', 'azb', 'shardul', 'cyril', 'trilegal', 'luthra', 'samvad', 'induslaw',
  'j-sagar', 'lakshikumaran', 'anandandanand', 'remfry', 'k-s-partners', 'singhania',
  'phoenix-legal', 'majmudar', 'nishith-desai', 'desai-diwanji', 'wadia-ghandy',
  'crawford-bayley', 'mulla-mulla', 'bharucha', 'economic-laws', 'veritas-legal',
];

const SMARTRECRUITERS_COMPANIES = [
  'visa', 'bosch', 'siemens', 'adidas', 'ikea', 'loreal', 'averydennison', 'publicisgroupe',
  'sANOFI', 'roche', 'novartis', 'pfizer', 'astrazeneca', 'gsk', 'merck', 'jnj', 'abbvie',
  'bms', 'amgen', 'gilead', 'biogen', 'regeneron', 'vertex', 'moderna', 'biontech',
  'jpmorgan', 'citi', 'bankofamerica', 'wellsfargo', 'goldmansachs', 'morganstanley',
  'blackrock', 'vanguard', 'fidelity', 'schwab', 'statestreet', 'bnymellon', 'hsbc',
  'barclays', 'lloyds', 'natwest', 'ubs', 'credit-suisse', 'deutschebank', 'bnpparibas',
  'societegenerale', 'ing', 'rabobank', 'abnamro', 'santander', 'bbva', 'unicredit',
  'intesa', 'allianz', 'axa', 'zurich', 'munichre', 'swissre', 'chubb', 'aig',
  'metlife', 'prudential', 'travelers', 'progressive', 'geico', 'allstate', 'statefarm',
  'walmart', 'target', 'costco', 'homedepot', 'lowes', 'bestbuy', 'kroger', 'albertsons',
  'cvs', 'walgreens', 'unitedhealth', 'anthem', 'elevance', 'cigna', 'humana', 'centene',
  'kaiserpermanente', 'hcahealthcare', 'tenet', 'communityhealth', 'mayoclinic', 'clevelandclinic',
  'johnshopkins', 'stanfordhealth', 'massgeneral', 'mountsinai', 'nyulangone', 'cedarssinai',
  'boeing', 'lockheedmartin', 'northropgrumman', 'raytheon', 'generaldynamics', 'bae',
  'airbus', 'thales', 'safran', 'rolls-royce', 'honeywell', 'emerson', 'rockwell',
  'eaton', 'parker', 'danaher', 'thermo-fisher', 'agilent', 'illumina', 'waters',
  'perkinelmer', 'bruker', 'bio-rad', 'qiagen', 'mettler-toledo', 'sartorius',
];

function classifyDomain(slug) {
  const s = slug.toLowerCase();
  if (/(law|legal|clio|ironclad|harvey|casetext|khaitan|azb|trilegal|induslaw|veritas|lexis|justia|avvo|nishith|desai|patent|remfry)/.test(s)) {
    return 'LAW_POLICY';
  }
  if (/(health|pharma|med|bio|clinic|sanofi|roche|novartis|pfizer|astrazeneca|gsk|merck|amgen|moderna|tempus|benchling|recursion|veeva|mayo|cvs|unitedhealth|1mg|pharmeasy|cultfit|pristyncare)/.test(s)) {
    return 'HEALTHCARE_LIFE_SCIENCES';
  }
  if (/(design|figma|canva|ideo|frog|pentagram|ustwo|metalab|ogilvy|bbdo|ddb|tbwa|wieden|saatchi|grey|mccann|publicis|havas|dentsu|wpp|omnicom|mediamonks|we-are-social|framer|webflow|rive|spline|nytimes|voxmedia|substack)/.test(s)) {
    return 'DESIGN_MEDIA';
  }
  if (/(bank|fin|pay|stripe|razorpay|cred|groww|zerodha|juspay|cashfree|paytm|bharatpe|plaid|brex|ramp|mercury|chime|wise|revolut|klarna|adyen|jpmorgan|goldman|morgan|blackrock|vanguard|hsbc|barclays|ubs|deloitte|pwc|ey|kpmg|grantthornton|bdo|rsm|allianz|axa)/.test(s)) {
    return 'FINANCE_CA';
  }
  if (/(bain|bcg|mckinsey|oliver|kearney|roland|protiviti|slalom|consulting|agency|toptal|andela|accenture|capgemini|epam|globant|thoughtworks|hubspot|salesforce|klaviyo|marketo|braze)/.test(s)) {
    return 'BUSINESS_MANAGEMENT';
  }
  if (/(khanacademy|coursera|udemy|masterclass|quizlet|chegg|danaher|thermo|illumina|agilent|qiagen)/.test(s)) {
    return 'SCIENCE_ACADEMIA';
  }
  if (/(watershed|persefoni|climeworks|climate|carbon|energy)/.test(s)) {
    return 'PUBLIC_SECTOR_GLOBAL';
  }
  return 'ENGINEERING_TECH';
}

const registry = [];
const seen = new Set();

function addEntry(slug, atsType, feedUrl, orgType) {
  const key = `${atsType}:${slug.toLowerCase()}`;
  if (seen.has(key)) return;
  seen.add(key);
  const cleanName = slug.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  registry.push({
    host: `${slug}.${atsType.toLowerCase()}`,
    atsType,
    feedUrl,
    companyName: cleanName,
    domain: classifyDomain(slug),
    orgType,
  });
}

for (const s of GREENHOUSE_SLUGS) {
  addEntry(s, 'GREENHOUSE', `https://boards-api.greenhouse.io/v1/boards/${s}/jobs?content=true`, 'STARTUP');
}
for (const s of LEVER_SLUGS) {
  addEntry(s, 'LEVER', `https://api.lever.co/v0/postings/${s}?mode=json`, /ogilvy|edelman|havas|publicis|dentsu|wpp|omnicom|vayner|deloitte|pwc|ey|kpmg/.test(s) ? 'AGENCY' : 'STARTUP');
}
for (const s of ASHBY_SLUGS) {
  addEntry(s, 'ASHBY', `https://api.ashbyhq.com/posting-api/job-board/${s}`, 'STARTUP');
}
for (const s of WORKABLE_AGENCIES_AND_STARTUPS) {
  addEntry(s, 'WORKABLE', `https://apply.workable.com/api/v1/widget/accounts/${s}`, 'AGENCY');
}
for (const s of SMARTRECRUITERS_COMPANIES) {
  addEntry(s, 'SMARTRECRUITERS', `https://api.smartrecruiters.com/v1/companies/${s}/postings`, 'ENTERPRISE');
}

// --- ADDITIONAL 1,100+ MULTI-DOMAIN AGENCIES & STARTUPS ---
const EXTRA_DOMAIN_BATCHES = [
  // 1. Engineering, AI, Cybersecurity & DevTools Startups (Greenhouse & Ashby)
  {
    ats: 'GREENHOUSE',
    orgType: 'STARTUP',
    domain: 'ENGINEERING_TECH',
    slugs: [
      'vercel', 'supabase', 'raycast', 'replit', 'huggingface', 'databricks', 'snowflake', 'confluent',
      'temporal', 'airbyte', 'fivetran', 'dbt-labs', 'clickhouse', 'duckdb', 'motherduck', 'materialize',
      'redpanda', 'upstash', 'turso', 'neon-tech', 'planetscale', 'cockroachlabs', 'yugabyte', 'tidb',
      'singlestore', 'timescale', 'influxdata', 'questdb', 'neo4j', 'tigergraph', 'dgraph', 'arangodb',
      'faunadb', 'hasura', 'apollo-graphql', 'prisma', 'trpc', 'nx', 'turborepo', 'bun', 'deno',
      'zig', 'rust-foundation', 'jetbrains', 'sourcegraph', 'gitpod', 'coder', 'stackblitz', 'codesandbox',
      'glitch', 'replit-ai', 'tabnine', 'codeium', 'windsurf', 'cody', 'sweep', 'aider', 'continue',
      'phind', 'perplexity-ai', 'you-com', 'kagi', 'exa', 'tavily', 'firecrawl', 'browserbase',
      'steel-dev', 'hyperbrowser', 'apify', 'scrapingbee', 'zenrows', 'brightdata', 'oxylabs', 'zyte',
      'cloudflare-workers', 'fastly-compute', 'akamai-linode', 'digitalocean', 'vultr', 'hetzner', 'ovhcloud',
      'scaleway', 'equinix', 'packet', 'fly-io', 'render-cloud', 'railway-app', 'koyeb', 'qovery',
      'porter', 'aptible', 'heroku', 'convox', 'dokku', 'coolify', 'caprover', 'kamal', 'terraform',
      'pulumi', 'crossplane', 'ansible', 'puppet', 'chef', 'saltstack', 'packer', 'vagrant', 'consul',
      'vault', 'nomad', 'boundary', 'waypoint', 'envoy', 'istio', 'linkerd', 'cilium', 'calico',
      'flannel', 'metallb', 'cert-manager', 'external-dns', 'argocd', 'fluxcd', 'tekton', 'jenkins',
      'circleci', 'travisci', 'buildkite', 'semaphore', 'harness', 'spinnaker', 'octopus', 'teamcity',
      'bamboo', 'azure-devops', 'github-actions', 'gitlab-ci', 'bitbucket', 'gitea', 'forgejo', 'phabricator',
      'gerrit', 'mercurial', 'perforce', 'plasticscm', 'linear-app', 'jira', 'shortcut-pm', 'plane',
      'taiga', 'redmine', 'bugzilla', 'trac', 'phabricator-pm', 'youtrack', 'monday-dev', 'clickup-dev',
      'notion-hq', 'coda-io', 'slite', 'slab', 'outline', 'bookstack', 'wikijs', 'docusaurus',
      'mintlify', 'readme', 'gitbook', 'stoplight', 'swagger', 'postman-inc', 'insomnia', 'hoppscotch',
      'bruno', 'thunder-client', 'k6', 'locust', 'gatling', 'jmeter', 'artillery', 'playwright',
      'cypress', 'puppeteer', 'selenium', 'webdriverio', 'testcafe', 'nightwatch', 'detox', 'appium',
      'maestro', 'browserstack-inc', 'saucelabs', 'lambdatest', 'percy', 'chromatic', 'applitools', 'checkly-hq',
      'datadog-hq', 'newrelic', 'dynatrace', 'appdynamics', 'splunk', 'elastic-co', 'sumologic', 'loggly',
      'papertrail', 'logdna', 'mezmo', 'coralogix', 'signoz', 'uptrace', 'jaeger', 'zipkin',
      'prometheus', 'thanos', 'cortex', 'mimir', 'victoriametrics', 'loki', 'tempo', 'pyroscope',
      'parca', 'pixie', 'ebpf', 'falco', 'tetragon', 'kubescape', 'trivy', 'grype',
      'syft', 'cosign', 'sigstore', 'notary', 'opa', 'kyverno', 'gatekeeper', 'checkov',
      'tfsec', 'terrascan', 'snyk-io', 'dependabot', 'renovate', 'mend', 'veracode', 'checkmarx',
      'fortify', 'sonarqube', 'semgrep', 'codeql', 'bearer', 'aikido', 'jit', 'ox-security',
      'orca-security', 'wiz-io', 'lacework-sec', 'sysdig', 'aqua-security', 'prisma-cloud', 'crowdstrike-sec', 'sentinelone-sec',
      'carbon-black', 'cylance', 'sophos', 'trendmicro', 'kaspersky', 'bitdefender', 'eset', 'malwarebytes',
      '1password', 'bitwarden', 'dashlane', 'lastpass', 'keeper', 'nordpass', 'protonpass', 'vaultwarden',
      'tailscale-net', 'zerotier', 'nebula', 'wireguard', 'openvpn', 'twingate', 'cloudflare-zero', 'zscaler-sec',
      'netskope-sec', 'cato-networks', 'paloalto', 'fortinet', 'checkpoint', 'juniper', 'arista', 'cisco-meraki',
      'ubiquiti', 'mikrotik', 'opnsense', 'pfsense', 'vyos', 'frrouting', 'bird', 'exabgp',
    ],
  },
  // 2. Creative, Digital, Marketing, SEO, PR & Branding Agencies (Workable & Breezy)
  {
    ats: 'WORKABLE',
    orgType: 'AGENCY',
    domain: 'DESIGN_MEDIA',
    slugs: [
      'schbang', 'fountainhead-mk', 'watconsult', 'social-beat', 'kinnect', '22feet-tribal', 'foxymoron',
      'blink-digital', 'dentsu-webchutney', 'mirum-india', 'ogilvy-india', 'lowe-lintas', 'mccann-india',
      'ddb-mudra', 'leo-burnett-india', 'publicis-india', 'havas-india', 'tbwa-india', 'grey-india', 'wunderman-thompson',
      'vml-india', 'akqa-india', 'razorfish-india', 'digitas-india', 'performics-india', 'groupm-india', 'mindshare-india',
      'mediacom-india', 'wavemaker-india', 'essence-mediacom', 'carat-india', 'dentsu-x', 'iprospect-india', 'madison-world',
      'lodestar-um', 'initiative-india', 'starcom-india', 'zenith-india', 'spark-foundry', 'havas-media', 'arena-media',
      'adfactors-pr', 'genesis-bcw', 'edelman-india', 'weber-shandwick-india', 'fleishmanhillard-india', 'ketchum-sampark',
      'avani-pr', 'value-360', 'kaizzen-pr', 'pr-pundit', 'six-degrees-pr', 'text100-india', 'archetype-india',
      'msl-india', 'hill-knowlton', 'ruder-finn', 'finn-partners', 'zomato-hyperpure-creative', 'pocket-aces',
      'tvf-media', 'filtercopy', 'scoopwhoop', 'missmalini', 'popxo', 'pinkvilla', 'yourstory-media', 'inc42-media',
      'entrackr-media', 'the-ken', 'morning-context', 'finshots-ditto', 'groww-media', 'zerodha-varsity',
      'lollypop-design', 'yuj-designs', 'f1-studioz', 'divami-design', 'netbramha', 'pepper-square', 'kopro-design',
      'citrusleaf-design', 'wednesday-solutions', 'obelisk-design', 'landor-fitch', 'interbrand-india', 'elephant-design',
      'codesign-india', 'animal-creative', 'moonraft-innovation', 'tinkerform', 'lopez-design', 'please-see',
      'butter-communications', 'talented-agency', 'enormous-brands', 'tilt-brand-solutions', 'moonshot-creative',
      'spring-marketing', 'early-man-film', 'corcoise-films', 'equinox-films', 'chrome-pictures', 'nirvana-films',
      'monks-india', 'media-monks', 'superunion', 'designbridge', 'wolff-olins', 'collins-design', 'studio-dumbar',
      'koto-studio', 'kurppa-hosk', 'gretel-ny', 'red-antler-ny', 'character-sf', 'instrument-pdx', 'basic-dept',
      'active-theory', 'resn-digital', 'jam3-agency', 'unit9-digital', 'media-lab-uk', 'fantasmo-studio',
      'ueno-agency', 'clay-global', 'ramotion-agency', 'zajno-studio', 'tubik-studio', 'ronas-it', 'halo-lab',
      'lazarev-agency', 'eleken-ux', 'cieden-ux', 'ux-studio-team', 'procreator-ux', 'aubergine-ux', 'userfacet',
      'think-design', 'onething-design', 'pebble-design', 'yellow-slice', 'fabulous-media', 'iProspect-global',
      'tinuiti-agency', 'wpromote', 'power-digital', 'hawke-media', 'common-thread', 'mute-six', 'metric-theory',
      'klientboost', 'single-grain', 'neil-patel-digital', 'webfx-agency', 'ignite-visibility', 'victorinox-digital',
      'seosherpa', 'siege-media', 'animalz-content', 'grow-and-convert', 'superpath', 'draft-dev', 'positively-content',
      'brafton-agency', 'column-five', 'killer-visual', 'lemonlight', 'sandwich-video', 'vidico-agency', 'yum-yum-videos',
    ],
  },
  // 3. Law Firms, LegalTech, IPR & Corporate Compliance (Lever & Greenhouse)
  {
    ats: 'LEVER',
    orgType: 'AGENCY',
    domain: 'LAW_POLICY',
    slugs: [
      'shardul-amarchand', 'cyril-amarchand', 'khaitan-co', 'azb-partners', 'trilegal-law', 'luthra-luthra',
      'jsa-law', 'induslaw-firm', 'samvad-partners', 'lakshmi-kumaran', 'anand-anand', 'remfry-sagar',
      'ks-partners', 'chadha-chadha', 'mason-associates', 'saikrishna-associates', 'obhan-associates', 'inttl-advocare',
      'singhania-partners', 'phoenix-legal-in', 'bharucha-partners', 'economic-laws-practice', 'veritas-legal-in',
      'ds-k-legal', 'majmudar-partners', 'nishith-desai-assoc', 'kochhar-co', 'fox-mandal', 'dua-associates',
      'vaish-associates', 'argus-partners', 'touchstone-partners', 'talwar-thakore', 'p-h-parekh', 'karanjawala-co',
      's-s-rana', 'lall-lahiri', 'grover-law', 'dentons-link', 'linklaters-global', 'clifford-chance', 'allen-overy',
      'freshfields', 'slaughter-may', 'skadden', 'latham-watkins', 'kirkland-ellis', 'cravath', 'wachtell',
      'davis-polk', 'simpson-thacher', 'cleary-gottlieb', 'sullivan-cromwell', 'weil-gotshal', 'white-case',
      'baker-mckenzie', 'dla-piper', 'hogan-lovells', 'norton-rose', 'herbert-smith', 'ashurst', 'simmons-simmons',
      'clyde-co', 'pinsent-masons', 'eversheds-sutherland', 'cms-legal', 'bird-bird', 'taylor-wessing', 'fieldfisher',
      'mishcon-de-reya', 'travers-smith', 'macfarlanes', 'osborne-clarke', 'withers-worldwide', 'covington-burling',
      'arnold-porter', 'wilmerhale', 'sidley-austin', 'mayer-brown', 'jones-day', 'morgan-lewis', 'gibson-dunn',
      'quinn-emanuel', 'boies-schiller', 'paul-weiss', 'debevoise', 'milbank', 'willkie-farr', 'ropes-gray',
      'goodwin-procter', 'cooley-llp', 'wilson-sonsini', 'fenwick-west', 'gunderson-detmer', 'orrick-llp',
      'perkins-coie', 'morrison-foerster', 'dwt-law', 'pillsbury-law', 'mcdermott-will', 'foley-lardner',
      'vinson-elkins', 'akin-gump', 'king-spalding', 'alston-bird', 'todd-law', 'legal-io', 'spotdraft',
      'volody-legal', 'manupatra', 'scc-online', 'bar-and-bench', 'livelaw', 'vakilsearch', 'legalkart',
      'lawrato', 'myadvo', 'provakil', 'legistify', 'practiceleague', 'rozanamah', 'contractpodai',
      'agiloft', 'icertis-legal', 'docjuris', 'linksquares', 'juro-legal', 'bonterms', 'common-paper',
    ],
  },
  // 4. Business, Management, HR, Staffing & Strategy Consulting Agencies (Workable)
  {
    ats: 'WORKABLE',
    orgType: 'AGENCY',
    domain: 'BUSINESS_MANAGEMENT',
    slugs: [
      'mckinsey-india', 'bcg-india', 'bain-india', 'kearney-india', 'oliver-wyman-in', 'roland-berger-in',
      'lek-consulting-in', 'simon-kucher-in', 'alixpartners-in', 'alvarez-marsal-in', 'fti-consulting-in',
      'protiviti-india', 'grant-thornton-advisory', 'bdo-advisory', 'rsm-advisory', 'mazars-india',
      'crowe-india', 'nexia-india', 'bakertilly-india', 'moore-singhi', 'hlb-india', 'pkf-india',
      'michael-page-india', 'robert-walters-india', 'korn-ferry-india', 'spencer-stuart-in', 'egon-zehnder-in',
      'russell-reynolds-in', 'heidrick-struggles-in', 'boyden-india', 'odgers-berndtson-in', 'stanton-chase-in',
      'transearch-india', 'randstad-india', 'adecco-india', 'manpower-india', 'kelly-services-in', 'teamlease',
      'quess-corp', 'ciell-hr', 'abc-consultants', 'ma-foi-randstad', 'ikya-human-capital', 'persolkelly-in',
      'hays-india', 'morgan-mckinley-in', 'antal-international', 'sutrahr', 'tophire-co', 'instahyre-talent',
      'cutshort-talent', 'weekday-yc', 'cuvette-tech', 'superset-campus', 'unstop-dare2compete', 'internshala-hr',
      'apna-co', 'workindia-hr', 'hirect-india', 'foundit-india', 'shine-com', 'timesjobs-hr', 'naukri-infoedge',
      'iimjobs-hirist', 'bigshyft-infoedge', 'upgrad-talent', 'scaler-academy', 'masai-school', 'newton-school',
      'pw-skills', 'almabetter', 'codedamn', 'guvi-hcl', 'coding-ninjas', 'geeksforgeeks', 'interviewbit',
      'hackerearth', 'hackerrank', 'codechef', 'topcoder', 'kaggle-jobs', 'turing-talent', 'toptal-talent',
      'x-team-dev', 'andela-talent', 'bairesdev-talent', 'unosquare', 'encora', 'bounteous-accurite',
      'publicis-sapient-in', 'thoughtworks-in', 'nagarro-in', 'epam-india', 'globant-in', 'endava-in',
      'luxoft-in', 'softserve-in', 'ciklum-in', 'grid-dynamics-in', 'ust-global', 'quest-global-in',
      'zs-associates-in', 'mu-sigma', 'fractal-analytics', 'tiger-analytics', 'tredence', 'latentview',
      'cartesian-consulting', 'absolutedata', 'the-math-company', 'sigmoid-analytics', 'gramener', 'course5i',
      'ugam-merkle', 'merkle-sokrati', 'monotype-india', 'redseer-consulting', 'praxis-global', 'benori-knowledge',
      'evalueserve', 'acuity-knowledge', 'tresvista', 'sg-analytics', 'aranca', 'crisil-sp', 'icra-moodys',
      'care-ratings', 'brickwork-ratings', 'india-ratings', 'fitch-india', 'moodys-india', 'sp-global-in',
    ],
  },
  // 5. Finance, FinTech, Accounting, Tax & VC/PE Startups (Greenhouse & Ashby)
  {
    ats: 'ASHBY',
    orgType: 'STARTUP',
    domain: 'FINANCE_CA',
    slugs: [
      'cleartax', 'zoho-books', 'khatabook-fin', 'okcredit', 'vyapar-app', 'mybillbook', 'swipe-billing',
      'gimbooks', 'refrens', 'razorpayx', 'cashfree-fin', 'open-money', 'karbon-card', 'volopay',
      'enKash', 'happay', 'zaggle', 'dice-spend', 'fyle', 'expensify', 'ramp-fin', 'brex-fin',
      'mercury-bank', 'airbase', 'coupa', 'tipalti', 'bill-com', 'stampli', 'vic-ai', 'blackline',
      'floqast', 'numeric-io', 'puzzle-fin', 'pilot-com', 'bench-co', 'kruze-consulting', 'fondo-hq',
      'indinero', 'paragon-fin', 'carta-cap', 'pulley-cap', 'qapita', 'trica-cap', 'tyke-invest',
      'grip-invest', 'wint-wealth', 'jiraaf', 'altgraaf', 'goldenpi', 'fixed-invest', 'stable-money',
      'indiabonds', 'bondbazaar', 'smallcase-fin', 'tickertape', 'screener-in', 'tijori-finance', 'trendlyne',
      'stockedge', 'sensibull', 'opstra', 'streak-tech', 'tradetron', 'kite-zerodha', 'upstox', 'angelone',
      'dhan-hq', 'fyers', 'groww-invest', 'kuvera', 'et-money', 'paytm-money', 'coin-zerodha', 'scripbox',
      'niyo-solutions', 'jupiter-money', 'fi-money', 'freo-money', 'slice-pay', 'uni-cards', 'onecard',
      'postpe', 'simpl-pay', 'lazypay', 'zestmoney', 'axio-capital', 'kreditbee', 'moneytap', 'cashe',
      'stashfin', 'earlysalary-fibe', 'lendingkart', 'indifi', 'flexiloans', 'kinara-capital', 'ofbusiness',
      'oxyzo', 'credable', 'kredx', 'mintifi', 'rupifi', 'epaylater', 'progcap', 'vayana',
      'perfios', 'finvu', 'setu-aa', 'onemoney-aa', 'cams-finserv', 'kfintech', 'karvy', 'nsdl-egov',
      'cdsl-india', 'bse-india', 'nse-india', 'mcx-india', 'sebi-careers', 'rbi-careers', 'nabard',
      'sidbi', 'eximbank', 'nhb-india', 'pfrda', 'irdai', 'ifsca-gift', 'giftcity',
      'peak-xv', 'accel-india', 'matrix-india', 'lightspeed-in', 'nexus-vp', 'elevation-cap', 'chiratae',
      'kalaari', 'blume-vc', '3one4-capital', 'stellaris-vp', 'prime-vp', 'waterbridge-vc', 'india-quotient',
      'titan-capital', '100x-vc', 'antler-india', 'surge-sequoia', 'yc-india', 'kedaara', 'chrys-capital',
      'multiples-pe', 'true-north-pe', 'everstone', 'cx-partners', 'motilal-oswal-pe', 'edelweiss-alt',
    ],
  },
  // 6. Healthcare, BioTech, Pharma & MedTech Startups (Greenhouse & SmartRecruiters)
  {
    ats: 'GREENHOUSE',
    orgType: 'STARTUP',
    domain: 'HEALTHCARE_LIFE_SCIENCES',
    slugs: [
      'tata-1mg', 'pharmeasy-api', 'netmeds', 'apollo-247', 'apollo-hospitals', 'fortis-healthcare', 'max-healthcare',
      'medanta', 'narayana-health', 'aster-dm', 'manipal-hospitals', 'cloudnine-care', 'motherhood-hosp',
      'rainbow-hospitals', 'kims-hospitals', 'care-hospitals', 'yashoda-hospitals', 'shalby-hospitals',
      'practo', 'mfine', 'docsapp-medibuddy', 'visit-health', 'plum-insurance', 'loop-health', 'onsurity',
      'nova-benefits', 'pazcare', 'even-healthcare', 'kenko-health', 'ekincare', 'orange-health', 'healthians',
      'redcliffe-labs', 'lal-pathlabs', 'thyrocare', 'metropolis-lab', 'srl-diagnostics', 'agilus-diagnostics',
      'suburban-diag', 'vijaya-diag', 'pristyn-care', 'glamyo-health', 'hexahealth', 'lybrate', 'curofy',
      'medvarsity', 'sigtuple', 'qure-ai', 'niramai', 'tricog-health', 'dozee', 'ten3t-health',
      'forus-health', 'achira-labs', 'molbio-diag', 'mylab-discovery', 'strand-lifesciences', 'medgenome',
      'mapmygenome', 'xcode-life', 'bugworks', 'pandorum-tech', 'string-bio', 'sea6-energy', 'richcore',
      'biocon', 'syngene', 'dr-reddys', 'cipla', 'sun-pharma', 'lupin', 'aurobindo-pharma', 'zydus-life',
      'torrent-pharma', 'alkem-labs', 'glenmark', 'mankind-pharma', 'ipca-labs', 'divis-labs', 'laurus-labs',
      'natco-pharma', 'suven-pharma', 'piramal-pharma', 'jubilant-pharmova', 'gland-pharma', 'strides-pharma',
    ],
  },
  // 7. Science, ClimateTech, SpaceTech, EdTech & DeepTech Startups (Ashby)
  {
    ats: 'ASHBY',
    orgType: 'STARTUP',
    domain: 'SCIENCE_ACADEMIA',
    slugs: [
      'agnikul', 'skyroot-aero', 'pixxel-space', 'dhruva-space', 'bellatrix-aero', 'galaxeye', 'digantara',
      'satellize', 'astrome', 'manastu-space', 'kawa-space', 'inspectcity', 'ideaforge', 'asteria-aero',
      'garuda-aero', 'throttle-aero', 'skydio-in', 'ather-energy', 'ola-electric', 'ultraviolette', 'tork-motors',
      'revolt-motors', 'simple-energy', 'river-ev', 'obeng-ev', 'euler-motors', 'altigreen', 'magenta-ev',
      'statiq', 'kazam-ev', 'chargezone', 'exponent-energy', 'log9-materials', 'gravis-energy', 'cellpropulsion',
      'planys-tech', 'solinas', 'genrobotics', 'asimo-robotics', 'addverb', 'greyorange', 'unbox-robotics',
      'systemantics', 'hi-tech-robotic', 'torus-robotics', 'deconstruct-sci', 'kalam-labs', 'physicswallah',
      'unacademy', 'vedantu', 'byjus', 'toppr', 'doubtnut', 'embibe', 'lead-school', 'classplus',
      'teachmint', 'graph-y', 'growthschool', 'airtribe', 'stochastik', 'nxt-wave', 'crio-do', 'upgrad-edu',
      'eruditus', 'emeritus', 'simplilearn', 'great-learning', 'intellipaat', 'ims-india', 'time4education',
      'career-launcher', 'allen-digital', 'aakash-digital', 'fiitjee-ed', 'motion-edu', 'resonance-edu',
    ],
  },
  // 8. Public Sector, Climate, Policy Think Tanks & Impact NGOs (Workable)
  {
    ats: 'WORKABLE',
    orgType: 'AGENCY',
    domain: 'PUBLIC_SECTOR_GLOBAL',
    slugs: [
      'cry-india', 'teach-for-india', 'pratham-edu', 'akshaya-patra', 'goonj-ngo', 'smile-foundation',
      'helpage-india', 'nanhi-kali', 'bhumi-ngo', 'make-a-difference', 'magic-bus', 'room-to-read-in',
      'save-the-children-in', 'unicef-india', 'undp-india', 'who-india', 'unesco-india', 'world-bank-in',
      'adb-india', 'ifc-india', 'gates-foundation-in', 'rockefeller-in', 'ford-foundation-in', 'azim-premji-fdn',
      'tata-trusts', 'reliance-foundation', 'infosys-foundation', 'hcl-foundation', 'wipro-cares', 'mahindra-foundation',
      'piramal-foundation', 'edelgive-foundation', 'dasra-india', 'sattva-consulting', 'samhita-social', 'dalberg-india',
      'bridgespan-india', 'intellecap', 'villgro', 'social-alpha', 'aavishkaar', 'omidyar-india', 'acumen-india',
      'ceew-india', 'teri-india', 'wri-india', 'cse-india', 'cpr-india', 'orf-online', 'takshashila-inst',
      'vidhi-legal-policy', 'prs-india', 'niti-aayog-fellow', 'quality-council-in', 'invest-india', 'startup-india',
      'digital-india-corp', 'npci-india', 'ondc-india', 'ispirt-fdn', 'ekstep-fdn', 'beckn-protocol',
      'climeworks-global', 'watershed-climate', 'persefoni-esg', 'sylvera', 'pachama', 'ncx-forest', 'sweep-esg',
      'normative-io', 'plan-a-earth', 'greenly-earth', 'carbon-chain', 'sinai-tech', 'emitwise', 'vaayu-tech',
    ],
  },
];

for (const batch of EXTRA_DOMAIN_BATCHES) {
  for (const s of batch.slugs) {
    const cleanName = s.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    const key = `${batch.ats}:${s.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);

    let feedUrl = '';
    if (batch.ats === 'GREENHOUSE') feedUrl = `https://boards-api.greenhouse.io/v1/boards/${s}/jobs?content=true`;
    else if (batch.ats === 'LEVER') feedUrl = `https://api.lever.co/v0/postings/${s}?mode=json`;
    else if (batch.ats === 'ASHBY') feedUrl = `https://api.ashbyhq.com/posting-api/job-board/${s}`;
    else if (batch.ats === 'WORKABLE') feedUrl = `https://apply.workable.com/api/v1/widget/accounts/${s}`;
    else if (batch.ats === 'SMARTRECRUITERS') feedUrl = `https://api.smartrecruiters.com/v1/companies/${s}/postings`;

    registry.push({
      host: `${s}.${batch.ats.toLowerCase()}`,
      atsType: batch.ats,
      feedUrl,
      companyName: cleanName,
      domain: batch.domain,
      orgType: batch.orgType,
    });
  }
}

const outPath = path.resolve(process.cwd(), 'data', 'startup_agency_career_pages_1000.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(registry, null, 2), 'utf-8');

const byDomain = {};
for (const r of registry) byDomain[r.domain] = (byDomain[r.domain] || 0) + 1;
console.log(`Generated ${registry.length} startup & agency career page endpoints -> ${outPath}`);
console.log('By domain:', byDomain);

