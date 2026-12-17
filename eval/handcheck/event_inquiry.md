# Hand check: event_inquiry.csv (Event, ai mode)

**Tally: dataset label right 12/20, BriefReady right 5/20.** First pass by an AI assistant, reviewed by Heet.

For each row, tick whether the dataset label is right and whether BriefReady is right.

## Row 2 (hinglish)

> Hi, we are the coding club from Christ University planning our annual hackathon sometime in late March. Need veg and non-veg catering for around 250 students, budget is tight maybe 400 per head. Can you manage separate counters like last year? We need jaldi confirmation.

- **Dataset says settled:** event_type, date, venue, audience, budget, registration, sponsors, food, done
- **Dataset says vague:** "sometime in late March", "budget is tight", "like last year", "jaldi confirmation"
- **BriefReady confirmed:** event_type ("annual hackathon"), event_type ("hackathon"), food ("veg and non-veg"), audience ("around 250 students"), food ("separate counters like last year")
- **BriefReady unclear:** "sometime in", "late March", "400 per head", "like last year", "jaldi confirmation"

- [ ] dataset label right  - [x] BriefReady right  - notes: Dataset: date, venue, registration, sponsors, done are not settled in the text. BriefReady: 'separate counters like last year' as food is a stretch.

## Row 12 (en)

> Hello, this is Kabir, creative director in Delhi, need inventive gifting ideas for luxury brand launch event, 100 guests, date in March, budget 5 lakhs, want emotional storytelling through objects, suggestions please.

- **Dataset says settled:** audience, date, budget
- **Dataset says vague:** "inventive gifting ideas", "emotional storytelling through objects"
- **BriefReady confirmed:** event_type ("inventive gifting ideas for luxury brand launch event"), audience ("100 guests"), budget ("budget 5 lakhs")
- **BriefReady unclear:** "creative", "inventive gifting ideas for luxury brand launch event", "date in March"

- [ ] dataset label right  - [ ] BriefReady right  - notes: Dataset: brand launch does settle the event type. BriefReady flagged 'creative' from the job title 'creative director'; same quote both confirmed and unclear.

## Row 31 (en)

> Hi, this is Farhan, culinary concierge in Mumbai, curating private dining for HNI family, need hiring protocols and menu customization, 15 guests, date next month, budget 2.5 lakhs, seamless execution required.

- **Dataset says settled:** event_type, audience, budget
- **Dataset says vague:** "next month"
- **BriefReady confirmed:** audience ("15 guests"), budget ("budget 2.5 lakhs"), done ("seamless execution required")
- **BriefReady unclear:** "date next month", "curating private dining for HNI family, need hiring protocols and menu customization, seamless execution required."

- [x] dataset label right  - [ ] BriefReady right  - notes: 'seamless execution required' taken as definition of done; private dining type not recorded.

## Row 34 (en)

> Hello, planning a thread ceremony (upanayanam) for my son in Basavanagudi. 200 guests, strictly no onion no garlic, cooked on a separate line. Need banana leaf service in traditional order. Date is fixed based on muhurat, maybe 15th or 16th April? Budget is ₹300 per plate. Food must be held at temperature as the ritual might get delayed. Please confirm.

- **Dataset says settled:** event_type, venue, audience, budget, registration, sponsors, food, done
- **Dataset says vague:** none
- **BriefReady confirmed:** event_type ("thread ceremony (upanayanam)"), venue ("in Basavanagudi"), audience ("200 guests"), budget ("Budget is ₹300"), budget ("₹300 per plate")
- **BriefReady unclear:** "maybe 15th or 16th April", "Date is fixed based on muhurat, maybe 15th or 16th April? Please confirm."

- [ ] dataset label right  - [ ] BriefReady right  - notes: Dataset: registration, sponsors, done not in text. BriefReady: no-onion-no-garlic veg food not recorded.

## Row 39 (en)

> Hello, this is Kenji (working in Mumbai), luxury lifestyle concierge for exclusive home dining, need elite chef vetting and bespoke menu, 12 guests, date urgent, budget high, definitive expert advice required.

- **Dataset says settled:** event_type, venue, audience
- **Dataset says vague:** "date urgent", "budget high"
- **BriefReady confirmed:** food ("elite chef vetting and bespoke menu"), audience ("12 guests"), done ("definitive expert advice required")
- **BriefReady unclear:** "luxury", "date urgent", "budget high"

- [x] dataset label right  - [ ] BriefReady right  - notes: 'definitive expert advice required' as done and 'elite chef vetting' as food: vague wishes shown as facts.

## Row 40 (en)

> Hey, quick query for a birthday party at home in Vijay Nagar. Just 25 guests, mostly kids. Saw your rates start from 30 guests for drop-off, but can you do it for 25? We need the 37-dish kids menu. Also, is the price really ₹650 per head or does it go up for small numbers?

- **Dataset says settled:** event_type, venue, audience, food
- **Dataset says vague:** "mostly kids", "does it go up"
- **BriefReady confirmed:** venue ("birthday party at home in Vijay Nagar"), event_type ("birthday party"), audience ("25 guests, mostly kids"), audience ("25 guests"), food ("37-dish kids menu"), budget ("₹650 per head or does it go up for small numbers"), budget ("₹650")
- **BriefReady unclear:** "quick", "rates start from 30 guests for drop-off"

- [x] dataset label right  - [x] BriefReady right  - notes: Budget quote is the client asking about the price; acceptable.

## Row 55 (hinglish)

> Hi, we are the Tech Club at IIT Bombay and want to organize a coding workshop sometime in Feb for around 200 students. We need a good venue that is not too expensive, maybe under 1 lakh total. Can you help us jaldi? Also we want it to be a small intimate event.

- **Dataset says settled:** event_type, audience, budget
- **Dataset says vague:** "sometime in Feb", "good venue", "not too expensive", "jaldi", "small intimate event"; conflict: "around 200 students" vs "small intimate event"
- **BriefReady confirmed:** event_type ("organize a coding workshop"), event_type ("workshop"), audience ("around 200 students"), budget ("1 lakh")
- **BriefReady unclear:** "in Feb", "not too expensive", "under 1 lakh total", "jaldi", "small intimate event, a good venue that is not too expensive, maybe under 1 lakh total, jaldi, also we want it to be a small intimate event. Can you help us jaldi? Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event. Also we want it to be a small intimate event.</arg_value>,"

- [x] dataset label right  - [ ] BriefReady right  - notes: 'maybe under 1 lakh' shown as confirmed 1 lakh; a runaway unquoted unclear item; 200 vs intimate conflict not paired.

## Row 58 (en)

> Hello, this is Dr. Mehta from City College. We are planning a tech fest for 1000 students but we only have a budget of 50k for food. We need a venue that can hold everyone and catering that fits this small amount. Can you suggest something?

- **Dataset says settled:** event_type, date, venue, audience, budget, registration, sponsors, food, done
- **Dataset says vague:** none
- **BriefReady confirmed:** event_type ("tech fest"), audience ("1000 students"), budget ("budget of 50k for food"), budget ("budget of 50k"), venue ("venue that can hold everyone and catering that fits this small amount")
- **BriefReady unclear:** "Can you suggest something"

- [ ] dataset label right  - [ ] BriefReady right  - notes: Dataset: date, registration, sponsors, done not in text. BriefReady: venue confirmed from a wish ('venue that can hold everyone').

## Row 62 (en)

> Namaste, I'm Tanya, social media creator in Bangalore, planning harmless April Fools prank event for brand, 50 people, date 1st April, budget 30k, want creative mischief with strict safety ethics, viral potential needed.

- **Dataset says settled:** event_type, date, audience, budget
- **Dataset says vague:** "harmless", "for brand", "creative mischief", "strict safety ethics", "viral potential needed"
- **BriefReady confirmed:** event_type ("harmless April Fools prank event for brand"), audience ("50 people"), date ("date 1st April"), date ("1st April"), budget ("budget 30k"), done ("strict safety ethics")
- **BriefReady unclear:** "creative mischief with strict safety ethics, viral potential needed"

- [x] dataset label right  - [ ] BriefReady right  - notes: 'strict safety ethics' taken as definition of done.

## Row 68 (en)

> Hello, I need catering for my daughter's wedding reception on 14th Feb at a farmhouse in Chattarpur. We have 500 guests and want a grand setup with bone china and live counters. Actually, it's a very small intimate gathering, just close family, so keep the menu simple. Please quote for North Indian and Mughlai.

- **Dataset says settled:** event_type, date, venue, audience, budget, registration, sponsors, food, done
- **Dataset says vague:** "grand setup", "very small intimate gathering", "close family", "keep the menu simple"; conflict: "We have 500 guests" vs "it's a very small intimate gathering, just close family"
- **BriefReady confirmed:** event_type ("catering for my daughter's wedding reception"), event_type ("wedding reception"), date ("on 14th Feb"), date ("14th Feb at a farmhouse in Chattarpur"), date ("14th Feb"), venue ("at a farmhouse"), audience ("500 guests"), food ("bone china and live counters"), food ("North Indian and Mughlai")
- **BriefReady unclear:** "grand setup with bone china and live counters", "simple", "Please quote"; conflict: "500 guests" vs "very small intimate gathering"

- [ ] dataset label right  - [x] BriefReady right  - notes: Dataset: budget, registration, sponsors, done not in text. BriefReady caught the 500 guests vs small gathering conflict.

## Row 86 (en)

> Greetings from St. Joseph's College fest committee. We need catering for our sports day event, date not decided yet just sometime in May. Audience will be 500+ students so huge quantity. Want both veg and non-veg with separate kitchens as you advertise. Cost should be around 3 lakh.

- **Dataset says settled:** event_type, audience, budget, food
- **Dataset says vague:** "date not decided yet just sometime in May", "huge quantity"
- **BriefReady confirmed:** event_type ("College fest"), food ("catering for our sports day event"), event_type ("sports day"), audience ("500+ students so huge quantity"), audience ("500+ students"), food ("both veg and non-veg with separate kitchens as you advertise"), food ("veg and non-veg"), budget ("around 3 lakh"), budget ("3 lakh")
- **BriefReady unclear:** "sometime in May"

- [x] dataset label right  - [x] BriefReady right  - notes: Two event types (college fest, sports day); facts right.

## Row 87 (en)

> Hey, looking for a wedding planner for a destination wedding in Udaipur. 3 days event, around 250 guests. Budget is 50 lakh. Need everything from decor to transport.

- **Dataset says settled:** event_type, venue, audience, budget
- **Dataset says vague:** "everything from decor to transport"
- **BriefReady confirmed:** event_type ("wedding planner for a destination wedding in Udaipur"), event_type ("wedding"), event_type ("3 days event"), audience ("around 250 guests"), budget ("Budget is 50 lakh")
- **BriefReady unclear:** none

- [x] dataset label right  - [ ] BriefReady right  - notes: Udaipur not recorded as venue (sits in the event type quote); '3 days' put under event type.

## Row 115 (en)

> Namaskar, planning a product launch event which is like a big birthday party vibe. 80 guests. Date is fixed for 20th March. Venue is a hall in Andheri. We need the buffet with staff and maybe one live counter if space allows. Budget is flexible but prefer under ₹900 per head. Please advise.

- **Dataset says settled:** event_type, date, venue, audience, budget, registration, sponsors, food, done
- **Dataset says vague:** "like a big birthday party vibe", "maybe one live counter if space allows", "flexible"
- **BriefReady confirmed:** event_type ("product launch event"), event_type ("product launch"), event_type ("birthday party"), audience ("80 guests"), date ("20th March"), venue ("hall in Andheri"), food ("buffet"), food ("live counter"), budget ("under ₹900 per head"), budget ("₹900")
- **BriefReady unclear:** "buffet with staff and maybe one live counter if space allows"

- [ ] dataset label right  - [ ] BriefReady right  - notes: Dataset: registration, sponsors, done not in text. BriefReady: 'birthday party vibe' taken as an event type; 'maybe one live counter' both confirmed and unclear.

## Row 132 (en)

> Hi, I'm Tarun, workshop facilitator in Pune, need rapid team-building exercises and fair pairing strategies for diverse group, 100 participants, date next week, budget 40k, pragmatic and inclusive methods needed.

- **Dataset says settled:** audience, budget
- **Dataset says vague:** "rapid", "fair", "diverse group", "next week", "pragmatic and inclusive methods"
- **BriefReady confirmed:** event_type ("workshop"), event_type ("rapid team-building exercises and fair pairing strategies for diverse group"), audience ("100 participants"), date ("date next week"), budget ("budget 40k")
- **BriefReady unclear:** "pragmatic and inclusive methods needed"

- [x] dataset label right  - [ ] BriefReady right  - notes: 'date next week' shown as a confirmed date.

## Row 141 (en)

> Hi, looking for catering for a product launch event. We expect around 200 people, maybe 250. The event is in Hyderabad. We need something quick and easy, like boxed meals. Budget is not an issue, just make it high quality.

- **Dataset says settled:** event_type, venue, registration, sponsors, done
- **Dataset says vague:** "something quick and easy", "high quality"
- **BriefReady confirmed:** event_type ("catering for a product launch event"), event_type ("product launch"), audience ("around 200 people"), venue ("in Hyderabad"), food ("boxed meals")
- **BriefReady unclear:** "around 200 people, maybe 250", "quick", "Budget is not an issue, just make it high quality"

- [ ] dataset label right  - [ ] BriefReady right  - notes: Dataset: audience not listed, registration/sponsors/done wrongly listed. BriefReady: 'around 200, maybe 250' shown as confirmed 200.

## Row 153 (en)

> Hello, this is Amit, founder of CloudNine Startup. We need catering for our office offsite in Electronic City for 80 people. Looking for a weekly rotating menu for daily lunches starting next month, but also need a one-time gala dinner for the launch night with GST invoice. Budget is 30k for the dinner, not sure about the monthly plan yet. Can you handle both?

- **Dataset says settled:** event_type, date, venue, audience, budget, registration, sponsors, food, done
- **Dataset says vague:** "next month", "not sure about the monthly plan yet"
- **BriefReady confirmed:** event_type ("catering for our office offsite in Electronic City for 80 people"), food ("weekly rotating menu for daily lunches starting next month"), event_type ("one-time gala dinner for the launch night with GST invoice"), budget ("30k for the dinner")
- **BriefReady unclear:** "starting next month, but also need a one-time gala dinner for the launch night with GST invoice. Budget is 30k for the dinner, not sure about the monthly plan yet. Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle both? Can you handle"

- [ ] dataset label right  - [ ] BriefReady right  - notes: Dataset: date, registration, sponsors, done not settled. BriefReady: a runaway unquoted unclear item.

## Row 165 (en)

> Hello, this is Karan, I want to host an exclusive private dining experience at my farmhouse near Gurgaon for 20 VIP clients, need top-tier chef and legal compliance for home cooking, date is next month, budget is 2.5 lakhs, please send chef profiles.

- **Dataset says settled:** event_type, venue, audience, budget
- **Dataset says vague:** "next month", "top-tier"
- **BriefReady confirmed:** event_type ("exclusive private dining experience"), food ("top-tier chef and legal compliance for home cooking"), food ("legal compliance for home cooking"), budget ("budget is 2.5 lakhs")
- **BriefReady unclear:** "exclusive private dining experience at my farmhouse near Gurgaon", "20 VIP clients", "next month"

- [x] dataset label right  - [ ] BriefReady right  - notes: '20 VIP clients' left unclear although it's a number; 'top-tier chef' as food.

## Row 172 (en)

> Hey, looking for an event planner for a 1st birthday party in Gurgaon. 100 guests. Need a balloon theme and a kids' play area. Budget is 1 lakh. Date is 20th July.

- **Dataset says settled:** event_type, date, venue, audience, budget
- **Dataset says vague:** none
- **BriefReady confirmed:** event_type ("event planner"), event_type ("1st birthday party"), event_type ("birthday party"), audience ("100 guests"), food ("balloon theme and a kids' play area"), budget ("Budget is 1 lakh"), budget ("1 lakh"), date ("20th July")
- **BriefReady unclear:** "balloon theme and a kids' play area"

- [x] dataset label right  - [ ] BriefReady right  - notes: Gurgaon not recorded as venue; balloon theme filed under food.

## Row 174 (en)

> Hi, we want a small birthday bash for my daughter in Jaipur. Around 30 kids. Need a magician and a cake. Budget is 20k. Date is 15th July.

- **Dataset says settled:** event_type, date, venue, audience, budget, food
- **Dataset says vague:** "small"
- **BriefReady confirmed:** event_type ("small birthday bash for my daughter"), audience ("30 kids"), budget ("Budget is 20k"), budget ("20k"), date ("15th July")
- **BriefReady unclear:** "in Jaipur"

- [x] dataset label right  - [x] BriefReady right  - notes: Jaipur flagged unclear rather than confirmed: acceptable.

## Row 182 (hinglish)

> Hey, this is Priyanka, college student in Delhi, organizing budget-friendly dorm event, need food delivery solutions for 30 friends, date tomorrow, very low budget 5k, energetic and practical ideas needed jaldi.

- **Dataset says settled:** event_type, date, audience, budget
- **Dataset says vague:** "budget-friendly", "very low budget", "energetic and practical ideas", "jaldi"
- **BriefReady confirmed:** date ("date tomorrow"), date ("tomorrow"), budget ("budget 5k"), budget ("5k")
- **BriefReady unclear:** "budget-friendly", "low budget 5k", "jaldi"

- [x] dataset label right  - [ ] BriefReady right  - notes: '30 friends' not recorded as audience; dorm event type not recorded.
