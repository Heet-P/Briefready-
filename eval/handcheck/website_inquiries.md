# Hand check: website_inquiries.csv (Website, ai mode)

**Tally: dataset label right 6/20, BriefReady right 7/20.** First pass by an AI assistant, reviewed by Heet.

For each row, tick whether the dataset label is right and whether BriefReady is right.

## Row 2 (en)

> Hello, I want a website for my restaurant. Please let me know the cost.

- **Dataset says settled:** purpose
- **Dataset says vague:** none
- **BriefReady confirmed:** purpose ("a website for my restaurant")
- **BriefReady unclear:** "let me know the cost", "No date was given for completion.", "No style or reference was provided."

- [x] dataset label right  - [ ] BriefReady right  - notes: Facts right; wrong only for two unquoted notes ('No date was given…'). Fixed after this run: unquoted items are dropped.

## Row 4 (en)

> Sandeep here from Jaipur. Need a website for my coaching classes. Should have student login, fee payment, and a blog section. Budget is 1 lakh. Domain and hosting I will handle, you just do the design and dev.

- **Dataset says settled:** purpose, features, design, budget, hosting
- **Dataset says vague:** none
- **BriefReady confirmed:** purpose ("website for my coaching classes"), features ("student login, fee payment, and a blog section"), budget ("1 lakh")
- **BriefReady unclear:** "No deadline was mentioned in the request"

- [ ] dataset label right  - [ ] BriefReady right  - notes: Dataset: design is not settled ('you just do the design'). BriefReady: 'Domain and hosting I will handle' not recorded; an unquoted note.

## Row 5 (en)

> Hi, I am Dr. Sharma. I need a professional clinic website for my practice in Bangalore with online booking and a patient portal. Budget is 40k, needs to be live by next Monday, and I want a .com domain.

- **Dataset says settled:** purpose, features, deadline, budget, hosting
- **Dataset says vague:** none
- **BriefReady confirmed:** purpose ("professional clinic website"), purpose ("for my practice in"), features ("online booking and a patient portal"), features ("booking"), budget ("Budget is 40k"), deadline ("by next Monday"), hosting (".com domain")
- **BriefReady unclear:** "professional"

- [x] dataset label right  - [x] BriefReady right  - notes: 

## Row 8 (hinglish)

> Hello sir, main ek gym khol raha hu Bangalore me aur mujhe ek simple website chahiye. Budget thoda kam hai, around 10k hi de sakta hu, par design premium hona chahiye. Pages ka pata nahi kitne honge, shayad 3 ya 4. Jaldi bana do please.

- **Dataset says settled:** purpose, pages, features, content, design, deadline, budget, hosting, done
- **Dataset says vague:** "thoda kam", "Jaldi bana do"
- **BriefReady confirmed:** features ("simple website chahiye"), budget ("around 10k hi de sakta hu"), budget ("10k"), pages ("3 ya 4")
- **BriefReady unclear:** "simple", "premium hona chahiye", "Jaldi bana do please"; conflict: "simple website chahiye" vs "premium hona chahiye"

- [ ] dataset label right  - [ ] BriefReady right  - notes: Dataset lists every decision as settled. BriefReady: 'simple website' filed as a feature; 'shayad 3 ya 4' pages shown as confirmed.

## Row 12 (en)

> Hi, I am Rahul from Pune. I need a modern website for my boutique ASAP but budget is only 10k. I want it to look very premium and high-end like the Gucci site, but also very simple and basic.

- **Dataset says settled:** purpose, design, deadline, budget
- **Dataset says vague:** "ASAP"; conflict: "very premium and high-end like the Gucci site" vs "very simple and basic"
- **BriefReady confirmed:** purpose ("website for my boutique"), budget ("10k")
- **BriefReady unclear:** "modern", "ASAP", "premium and high-end like the Gucci site", "very simple and basic"; conflict: "premium and high-end like the Gucci site" vs "very simple and basic"; "10k" vs "premium and high-end like the Gucci site"

- [ ] dataset label right  - [x] BriefReady right  - notes: Dataset: design and deadline (ASAP) are not settled. BriefReady caught both conflicts.

## Row 20 (hinglish)

> Hi, I run a small bakery in Pune and need a modern website ASAP. I want it to look premium like the Starbucks site but my budget is very tight, maybe around 10k. Can you make it happen jaldi?

- **Dataset says settled:** purpose, pages, features, content, design, deadline, budget, hosting, done
- **Dataset says vague:** "modern", "ASAP", "premium like the Starbucks site", "very tight", "jaldi"; conflict: "look premium like the Starbucks site" vs "budget is very tight, maybe around 10k"
- **BriefReady confirmed:** purpose ("small bakery in Pune"), purpose ("modern website"), budget ("around 10k"), budget ("10k")
- **BriefReady unclear:** "modern", "ASAP", "premium", "like the Starbucks site", "jaldi"; conflict: "premium like the Starbucks site" vs "budget is very tight"

- [ ] dataset label right  - [ ] BriefReady right  - notes: Dataset lists every decision as settled. BriefReady: 'maybe around 10k' shown as a confirmed 10k (hedge guard fixed after this run).

## Row 22 (en)

> Hello, I am starting a restaurant in Chennai and need a website with a menu and table reservation feature. The design should be colorful and vibrant. I can pay about 20k and need it in 10 days. Please tell me if you can handle the hosting as well.

- **Dataset says settled:** purpose, pages, features, content, design, deadline, budget, hosting, done
- **Dataset says vague:** none
- **BriefReady confirmed:** purpose ("need a website"), features ("a menu"), features ("table reservation feature"), budget ("pay about 20k"), budget ("20k"), deadline ("need it in 10 days"), deadline ("in 10 days")
- **BriefReady unclear:** "colorful and vibrant"

- [ ] dataset label right  - [x] BriefReady right  - notes: Dataset lists every decision as settled.

## Row 24 (hinglish)

> Hi, I run a small NGO in Pune working for education. We need a simple website jaldi, maybe 4-5 pages like Home, About, Projects, and Contact. Budget is tight, around 15k only, but I want it to look very premium and modern. Also, we need the domain and hosting done by you. Can you start ASAP?

- **Dataset says settled:** purpose, pages, features, content, design, deadline, budget, hosting, done
- **Dataset says vague:** "simple website", "jaldi", "look very premium and modern", "ASAP"; conflict: "Budget is tight, around 15k only" vs "want it to look very premium and modern"
- **BriefReady confirmed:** purpose ("simple website"), pages ("5 pages"), pages ("Home, About, Projects, and Contact"), pages ("Home, About, Projects"), budget ("around 15k only"), budget ("15k"), hosting ("domain and hosting done by you")
- **BriefReady unclear:** "simple", "jaldi", "maybe 4-5 pages like Home, About, Projects, and Contact", "very premium and modern", "ASAP"

- [ ] dataset label right  - [ ] BriefReady right  - notes: Dataset lists every decision as settled. BriefReady: 'maybe 4-5 pages like…' shown as confirmed pages; budget vs premium conflict missed.

## Row 26 (en)

> Hi, I run a small bakery in Pune and need a website jaldi. I want something modern like the Starbucks site but not too costly, maybe around 15k. Can you make it ASAP with a menu page and online booking?

- **Dataset says settled:** purpose, pages, features, content, design, deadline, budget, hosting, done
- **Dataset says vague:** "modern", "like the Starbucks site", "not too costly", "ASAP"
- **BriefReady confirmed:** purpose ("a website"), pages ("menu page"), features ("online booking")
- **BriefReady unclear:** "jaldi", "modern like the Starbucks site", "not too costly, maybe around 15k", "ASAP", "You want the site completed quickly.", "Unclear point"; conflict: "small" vs "online booking"

- [ ] dataset label right  - [ ] BriefReady right  - notes: Dataset lists every decision as settled. BriefReady: false conflict 'small' vs 'online booking'; filler items.

## Row 30 (en)

> Hello, this is Rajesh from Mumbai running a small bakery, and I need a modern website like the Starbucks one but not too costly, maybe around 25k, and please make it ASAP because my old page is down.

- **Dataset says settled:** purpose, design, deadline, budget
- **Dataset says vague:** "modern website", "like the Starbucks one", "not too costly", "ASAP"
- **BriefReady confirmed:** purpose ("a modern website"), budget ("around 25k"), budget ("25k"), features ("old page is down")
- **BriefReady unclear:** "modern", "like the Starbucks one", "ASAP"

- [ ] dataset label right  - [ ] BriefReady right  - notes: Dataset: design, deadline, budget are hedged, not settled. BriefReady: 'old page is down' filed as a feature; 'maybe around 25k' confirmed.

## Row 31 (en)

> Hi, I need a website for my imitation jewellery shop in Jaipur called Sparkle & Glow. I want it to look modern and premium like the Starbucks site but not too costly, maybe around 15k. Can you make it ASAP?

- **Dataset says settled:** purpose, pages, features, content, design, deadline, budget, hosting, done
- **Dataset says vague:** "modern and premium", "not too costly", "ASAP"
- **BriefReady confirmed:** purpose ("website for my imitation jewellery shop in Jaipur called Sparkle & Glow"), purpose ("for my imitation jewellery"), purpose ("imitation jewellery shop in Jaipur called Sparkle & Glow")
- **BriefReady unclear:** "modern and premium like the Starbucks site", "not too costly, maybe around 15k", "ASAP"

- [ ] dataset label right  - [x] BriefReady right  - notes: Dataset lists every decision as settled.

## Row 34 (en)

> Hi, I run a small bakery in Jaipur and need a modern website ASAP, something simple like the Starbucks site but not too costly. My budget is around 15k rupees and I want it done jaldi, maybe in 2 weeks. Actually, I also want it to be very premium with lots of animations, but keep the price low. Please let me know if you can help.

- **Dataset says settled:** purpose, pages, features, content, design, deadline, budget, hosting, done
- **Dataset says vague:** "modern", "simple", "like the Starbucks site", "not too costly", "ASAP", "jaldi", "very premium", "lots of animations"; conflict: "not too costly" vs "very premium with lots of animations"
- **BriefReady confirmed:** purpose ("small bakery in Jaipur"), budget ("15k rupees"), deadline ("in 2 weeks"), deadline ("2 weeks")
- **BriefReady unclear:** "modern", "ASAP", "simple", "like the Starbucks site", "jaldi", "very premium with lots of animations"; conflict: "keep the price low" vs "very premium with lots of animations"

- [ ] dataset label right  - [ ] BriefReady right  - notes: Dataset lists every decision as settled. BriefReady: 'maybe in 2 weeks' shown as a confirmed deadline (hedge guard fixed after this run).

## Row 38 (hinglish)

> Namaste, mere paas ek bakery hai Pune mein aur mujhe ek website chahiye jisme online booking ho. Budget thoda kam hai, around 8-9k, aur design simple hona chahiye. Kya aap kal tak bana sakte ho?

- **Dataset says settled:** purpose, pages, features, content, deadline, budget, hosting, done
- **Dataset says vague:** "thoda kam", "simple"
- **BriefReady confirmed:** purpose ("website chahiye"), features ("online booking ho"), features ("booking"), budget ("around 8-9k"), budget ("9k"), deadline ("kal tak bana sakte ho")
- **BriefReady unclear:** "design simple hona chahiye"; conflict: "simple" vs "online booking ho"

- [ ] dataset label right  - [ ] BriefReady right  - notes: Dataset lists every decision as settled. BriefReady: weak conflict 'simple' vs 'online booking'.

## Row 42 (en)

> Hi, I run a small bakery in Pune and need a website ASAP. I want something modern and simple, maybe like the Starbucks site but not too costly. My budget is around 15k. Also, I need it done by next week but I don't have any photos or text ready yet.

- **Dataset says settled:** purpose, pages, features, content, design, deadline, budget, hosting, done
- **Dataset says vague:** "modern and simple", "like the Starbucks site", "not too costly", "by next week"
- **BriefReady confirmed:** budget ("around 15k"), budget ("15k"), deadline ("by next week")
- **BriefReady unclear:** "ASAP", "modern and simple, maybe like the Starbucks site but not too costly", "I don't have any photos or text ready yet"

- [ ] dataset label right  - [ ] BriefReady right  - notes: Dataset lists every decision as settled. BriefReady: the bakery purpose not recorded.

## Row 46 (hi)

> नमस्ते, मुझे अपने क्लिनिक के लिए एक website चाहिए। मुझे सिर्फ एक page चाहिए जिसमें मेरी details हों, लेकिन मुझे उसमें बहुत सारे categories और sections भी चाहिए। budget ₹20,000 है।

- **Dataset says settled:** purpose, pages, features, content, budget
- **Dataset says vague:** "बहुत सारे"
- **BriefReady confirmed:** purpose ("एक website चाहिए"), pages ("सिर्फ एक page चाहिए"), features ("बहुत सारे categories और sections"), budget ("₹20,000 है")
- **BriefReady unclear:** "बहुत सारे categories और sections", "Unclear point"; conflict: "सिर्फ एक page चाहिए" vs "बहुत सारे categories और sections भी चाहिए"

- [ ] dataset label right  - [ ] BriefReady right  - notes: Dataset: content not settled; one page vs many sections conflict not marked. BriefReady: 'बहुत सारे sections' both confirmed and unclear; a filler item.

## Row 47 (hi)

> नमस्ते, मैं लखनऊ में एक क्लिनिक चलाता हूं। मुझे एक simple website चाहिए जिसमें doctor की booking हो सके। Budget 1 lakh है लेकिन मुझे यह very cheap में चाहिए। क्या आप कल तक डेमो भेज सकते हैं?

- **Dataset says settled:** purpose, features, deadline, budget
- **Dataset says vague:** "simple", "very cheap"
- **BriefReady confirmed:** features ("simple website"), features ("doctor की booking"), budget ("Budget 1 lakh है लेकिन मुझे यह very cheap में चाहिए")
- **BriefReady unclear:** "simple", "very cheap में चाहिए", "कल तक डेमो भेज सकते हैं", "Wants simple website but no design references or style details provided."; conflict: "simple" vs "doctor की booking"

- [x] dataset label right  - [ ] BriefReady right  - notes: 'simple website' filed as a feature; budget quote includes 'very cheap'; weak conflict.

## Row 48 (hinglish)

> Bhai, mere coaching class ke liye ek website chahiye. Content and photos main dunga, bas ek decent design bana do. Budget is 1 lakh, but please keep it not too costly. Contact me soon.

- **Dataset says settled:** purpose, content, budget
- **Dataset says vague:** "decent design", "not too costly", "soon"
- **BriefReady confirmed:** purpose ("ek website chahiye"), content ("Content and photos main dunga"), budget ("Budget is 1 lakh")
- **BriefReady unclear:** "decent design bana do", "not too costly", "Contact me soon"

- [x] dataset label right  - [x] BriefReady right  - notes: 

## Row 52 (hi)

> नमस्ते, मैं डॉ. वर्मा हूँ दिल्ली से, क्लिनिक के लिए वेबसाइट चाहिए जो बहुत सिंपल हो लेकिन दिखने में modern लगे। बजट 1 लाख है पर हमें सस्ता चाहिए, और फीचर्स बहुत एडवांस होने चाहिए जैसे ऑनलाइन अपॉइंटमेंट।

- **Dataset says settled:** purpose, features, budget
- **Dataset says vague:** "बहुत सिंपल", "modern लगे", "सस्ता", "बहुत एडवांस"
- **BriefReady confirmed:** purpose ("वेबसाइट चाहिए"), budget ("बजट 1 लाख है"), features ("ऑनलाइन अपॉइंटमेंट")
- **BriefReady unclear:** "दिखने में modern लगे", "हमें सस्ता चाहिए"

- [x] dataset label right  - [ ] BriefReady right  - notes: 'बहुत सिंपल' vs 'बहुत एडवांस' not flagged.

## Row 57 (en)

> Hi, I run a small bakery in Pune and need a modern website ASAP, something simple like the Starbucks site but not too costly. My budget is around ₹45,000 and I need it done by next month, but honestly I also want it to be very cheap since I am just starting. Please let me know if you can help jaldi.

- **Dataset says settled:** purpose, pages, features, content, design, deadline, budget, hosting, done
- **Dataset says vague:** "modern", "simple", "not too costly", "very cheap"; conflict: "not too costly" vs "very cheap"
- **BriefReady confirmed:** purpose ("small bakery in Pune"), budget ("₹45,000"), deadline ("by next month")
- **BriefReady unclear:** "modern", "ASAP", "simple like the Starbucks site but not too costly", "very cheap since I am just starting", "jaldi"; conflict: "₹45,000" vs "very cheap since I am just starting"

- [ ] dataset label right  - [x] BriefReady right  - notes: Dataset lists every decision as settled.

## Row 58 (hinglish)

> Hello developer, I am Priya Sharma running a gym in Pune, looking for someone to build a booking site quickly jaldi karna hai because we are launching soon. The design should be thoda premium feel but please keep it under 20,000 rupees only, and make sure it works on mobile also.

- **Dataset says settled:** purpose, budget
- **Dataset says vague:** "quickly jaldi karna hai", "soon", "thoda premium feel"
- **BriefReady confirmed:** purpose ("build a booking site"), features ("booking"), budget ("under 20,000 rupees only"), budget ("20,000 rupees"), features ("works on mobile also")
- **BriefReady unclear:** "quickly jaldi karna hai because we are launching soon", "thoda premium feel"

- [x] dataset label right  - [x] BriefReady right  - notes: 
