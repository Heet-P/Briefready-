# Hand check: event_inquiries_hindi.csv (Event, ai mode)

**Tally: dataset label right 17/20, BriefReady right 11/20.** First pass by an AI assistant, reviewed by Heet.

For each row, tick whether the dataset label is right and whether BriefReady is right.

## Row 4 (hi)

> नमस्ते, हमें corporate offsite के लिए जयपुर जाना है। 50 employees होंगे और budget ₹500 प्रति व्यक्ति है खाने के लिए। हम चाहते हैं कि सब कुछ luxurious हो पर खर्च बहुत कम रहे।

- **Dataset says settled:** event_type, venue, audience, budget
- **Dataset says vague:** "बहुत कम"; conflict: "सब कुछ luxurious हो" vs "खर्च बहुत कम रहे"
- **BriefReady confirmed:** event_type ("corporate offsite"), audience ("50 employees होंगे और budget ₹500 प्रति व्यक्ति है खाने के लिए"), budget ("budget ₹500"), budget ("₹500 प्रति व्यक्ति है खाने के लिए")
- **BriefReady unclear:** "luxurious हो पर खर्च बहुत कम रहे।"

- [x] dataset label right  - [ ] BriefReady right  - notes: Missed the city (जयपुर) as venue. Luxurious-vs-cheap pull flagged as unclear.

## Row 6 (hi)

> हाय, मॉस्को स्टाइल में एक इंटीमेट होम गैदरिंग रखनी है जिसके लिए लोकल टैलेंट और मेनू प्लानिंग की हेल्प चाहिए। कांट्रैक्ट नेगोशिएशन में थोड़ी दिक्कत आ रही है, क्या आप कोई प्रागमैटिक सॉल्यूशन दे सकते हैं ताकि इवेंट स्मूथ चल सके? बजट लगभग ₹1,50,000 है।

- **Dataset says settled:** event_type, budget
- **Dataset says vague:** "इंटीमेट", "लोकल टैलेंट", "मेनू प्लानिंग", "थोड़ी दिक्कत", "प्रागमैटिक सॉल्यूशन", "स्मूथ चल सके"
- **BriefReady confirmed:** food ("लोकल टैलेंट और मेनू प्लानिंग की हेल्प चाहिए"), budget ("₹1,50,000 है"), budget ("₹1,50,000")
- **BriefReady unclear:** "मॉस्को स्टाइल में एक इंटीमेट होम गैदरिंग रखनी है"

- [x] dataset label right  - [ ] BriefReady right  - notes: Food confirmed from 'मेनू प्लानिंग की हेल्प चाहिए': a request for help, not a food choice.

## Row 10 (hi)

> भाई, एक sangeet function arrange करना है। 200 लोग होंगे और budget 5 लाख है। बस ऐसा venue चाहिए जो जयपुर में हो और parking की जगह हो।

- **Dataset says settled:** event_type, venue, audience, budget
- **Dataset says vague:** none
- **BriefReady confirmed:** event_type ("sangeet function arrange करना है"), event_type ("sangeet"), audience ("200 लोग होंगे"), audience ("200 लोग"), budget ("budget 5 लाख है"), venue ("venue चाहिए जो जयपुर में हो और parking की जगह हो")
- **BriefReady unclear:** none

- [x] dataset label right  - [x] BriefReady right  - notes: 

## Row 12 (hi)

> नमस्ते, हमें एक workshop करनी है। budget ₹5,000 है और 10 लोग आएंगे। venue छोटा होना चाहिए, पर हमें बहुत बड़ी जगह चाहिए ताकि सब आराम से घूम सकें।

- **Dataset says settled:** event_type, audience, budget
- **Dataset says vague:** "छोटा होना चाहिए", "बहुत बड़ी जगह चाहिए"; conflict: "venue छोटा होना चाहिए" vs "हमें बहुत बड़ी जगह चाहिए"
- **BriefReady confirmed:** event_type ("workshop"), budget ("budget ₹5,000"), budget ("₹5,000"), audience ("10 लोग आएंगे"), audience ("10 लोग")
- **BriefReady unclear:** "venue छोटा होना चाहिए, पर हमें बहुत बड़ी जगह चाहिए ताकि सब आराम से घूम सकें"

- [x] dataset label right  - [x] BriefReady right  - notes: Small-vs-big venue flagged as unclear (quote covers both halves), not as a conflict.

## Row 15 (hi)

> हेलो, हम हाई प्रोफाइल क्लाइंट्स के लिए एक एक्सक्लूसिव होम डाइनिंग इवेंट प्लान कर रहे हैं टोक्यो स्टाइल में, क्या आप प्राइवेट शेफ्स की लिस्ट दे सकते हैं जो बेस्पोक मेनू बना सकें? बजट की कोई प्रॉब्लम नहीं है बस सर्विस लॉजिस्टिक्स सीमलेस होनी चाहिए।

- **Dataset says settled:** event_type
- **Dataset says vague:** "हाई प्रोफाइल क्लाइंट्स", "एक्सक्लूसिव", "टोक्यो स्टाइल", "बेस्पोक मेनू", "बजट की कोई प्रॉब्लम नहीं है", "सीमलेस"
- **BriefReady confirmed:** food ("बेस्पोक मेनू बना सकें"), done ("सर्विस लॉजिस्टिक्स सीमलेस होनी चाहिए")
- **BriefReady unclear:** "टोक्यो स्टाइल में", "कोई प्रॉब्लम नहीं है"

- [x] dataset label right  - [ ] BriefReady right  - notes: 'सर्विस लॉजिस्टिक्स सीमलेस' taken as definition of done; food over-claimed; home dining event type missed.

## Row 18 (hi)

> हमारी कंपनी का annual offsite प्लान कर रहे हैं, लगभग 40-50 लोग होंगे और budget भी फ्लेक्सिबल है बस ज़्यदा महंगा नहीं होना चाहिए। तारीख अभी फाइनल नहీं है शायद दिसंबर के अंत में या जनवरी की शुरुआत में कर लेंगे, venue दिल्ली NCR में कोई अच्छी जगह बताइए। खाने का इंतज़ाम कैटरिंग वाला करेगा या इन-हाउस होगा ये भी कन्फर्म नहीं है, बाकी सब जल्दी बता दो।

- **Dataset says settled:** event_type, venue, audience, registration, sponsors, done
- **Dataset says vague:** "budget भी फ्लेक्सिबल है", "शायद दिसंबर के अंत में या जनवरी की शुरुआत में", "कोई अच्छी जगह", "बाकी सब जल्दी बता दो"
- **BriefReady confirmed:** event_type ("annual offsite प्लान कर रहे हैं"), audience ("लगभग 40-50 लोग होंगे"), audience ("50 लोग"), date ("दिसंबर के अंत में या जनवरी की शुरुआत में कर लेंगे")
- **BriefReady unclear:** "भी फ्लेक्सिबल है बस ज़्यदा महंगा नहीं होना चाहि", "venue दिल्ली NCR में कोई अच्छी जगह बताइए", "जल्दी"

- [ ] dataset label right  - [ ] BriefReady right  - notes: Dataset: registration, sponsors, done are not in the text. BriefReady: 'Dec end or Jan start' shown as a confirmed date.

## Row 19 (hi)

> हमारी स्टार्टअप टीम के लिए एक छोटा सा product launch प्लान कर रहे हैं, शायद मार्च के अंत में कभी हो जाएगा। बजट तो अभी फाइनल नहीं हुआ है, लेकिन ज़्यादा महंगा नहीं होना चाहिए। venue की तलाश है बैंगलोर में, लगभग 50 लोग आएंगे। खाने का इंतज़ाम ज़रूर करवाना है, पर sponsors के बारे में अभी कुछ तय नहीं किया। registration कैसे होगा ये भी क्लियर नहीं है, बस जल्दी बताओ क्या possible है।

- **Dataset says settled:** event_type, venue, audience, food
- **Dataset says vague:** "मार्च के अंत में कभी", "ज़्यादा महंगा नहीं", "जल्दी बताओ"
- **BriefReady confirmed:** event_type ("product launch प्लान कर रहे हैं"), event_type ("product launch"), audience ("लगभग 50 लोग आएंगे"), audience ("लगभग 50 लोग")
- **BriefReady unclear:** "मार्च के अंत में कभी", "ज़्यादा महंगा नहीं होना चाहिए", "बैंगलोर में", "खाने का इंतज़ाम ज़रूर करवाना है", "sponsors के बारे में अभी कुछ तय नहीं किया", "registration कैसे होगा ये भी क्लियर नहीं है", "जल्दी बताओ क्या possible है"

- [x] dataset label right  - [x] BriefReady right  - notes: City flagged as unclear (venue still to find): acceptable.

## Row 26 (hi)

> अरे यार, बैंगलोर में एक छोटा सा फैमिली फंक्शन रखना है करीब 50 लोगों के लिए, गिफ्टिंग के लिए कुछ स्पेशल आइडिया चाहिए जो साउथ इंडियन कल्चर के हिसाब से हो। पता नहीं बजट 30 हज़ार में मैनेज होगा या नहीं, जल्दी बताओ।

- **Dataset says settled:** event_type, venue, audience, budget
- **Dataset says vague:** "छोटा सा", "कुछ स्पेशल आइडिया"
- **BriefReady confirmed:** event_type ("एक छोटा सा फैमिली फंक्शन"), audience ("करीब 50 लोगों के लिए"), audience ("करीब 50 लोगों")
- **BriefReady unclear:** "बजट 30 हज़ार में मैनेज होगा या नहीं", "जल्दी बताओ"

- [ ] dataset label right  - [ ] BriefReady right  - notes: Dataset: budget is 'पता नहीं 30 हज़ार में मैनेज होगा', not settled. BriefReady: missed बैंगलोर as venue.

## Row 28 (hi)

> हमारे कॉलेज की तरफ से एक tech fest करवाना है फरवरी में कभी, शायद 200-250 छात्र आएंगे। Venue दिल्ली में कोई अच्छी जगह होनी चाहिए और budget लगभग 1.5 लख रुपये है। Registration का_process अभी तय नहीं हुआ है और sponsors के बारे में भी कुछ फाइनल नहीं किया।

- **Dataset says settled:** event_type, audience, budget
- **Dataset says vague:** "फरवरी में कभी", "कोई अच्छी जगह", "अभी तय नहीं हुआ है", "कुछ फाइनल नहीं किया"
- **BriefReady confirmed:** event_type ("tech fest"), budget ("1.5 लख रुपये है")
- **BriefReady unclear:** "फरवरी में कभी", "200-250 छात्र आएंगे", "Venue दिल्ली में कोई अच्छी जगह होनी चाहिए", "date is vague February timing alternative reading 2 of 2 for date question options: [["

- [x] dataset label right  - [ ] BriefReady right  - notes: One junk unclear item (model text 'date is vague February timing…', flagged as quote not found).

## Row 29 (hi)

> हमारे कॉलेज क्लब को फरवरी में कभी एक हैकाथोन कराना है, लगभग 200 स्टूडेंट्स आएंगे और बजट 50 हज़ार के आसपास रखना है, पर venue थोड़ा प्रीमियम चाहिए जो ज़्यादा महंगा न हो।

- **Dataset says settled:** event_type, audience, budget
- **Dataset says vague:** "फरवरी में कभी", "ज़्यादा महंगा न हो"
- **BriefReady confirmed:** event_type ("हैकाथोन कराना है"), audience ("लगभग 200 स्टूडेंट्स आएंगे"), budget ("बजट 50 हज़ार के आसपास रखना है")
- **BriefReady unclear:** "फरवरी में कभी", "थोड़ा प्रीमियम चाहिए जो ज़्यादा महंगा न हो"

- [x] dataset label right  - [x] BriefReady right  - notes: 

## Row 32 (hi)

> सुनिए, हमें एक conference organize करनी है। 100 लोग आएंगे और budget ₹1 लाख है। venue दिल्ली में होना चाहिए और date 20 जनवरी है। रजिस्ट्रेशन process आप संभाल लेंगे?

- **Dataset says settled:** event_type, date, venue, audience, budget
- **Dataset says vague:** none
- **BriefReady confirmed:** event_type ("conference organize करनी है"), event_type ("conference"), audience ("100 लोग आएंगे"), audience ("100 लोग"), budget ("budget ₹1 लाख है"), budget ("budget ₹1"), venue ("venue दिल्ली में होना चाहिए"), date ("date 20 जनवरी है"), date ("20 जनवरी")
- **BriefReady unclear:** "रजिस्ट्रेशन process आप संभाल लेंगे"

- [x] dataset label right  - [x] BriefReady right  - notes: 

## Row 33 (hi)

> हमारा कॉलेज क्लब मार्च में कभी एक छोटा सा tech fest प्लान कर रहा है, शायद 200 के आसपास स्टूडेंट्स आएंगे। बजट तो फिलहाल क्लियर नहीं है बस ज़्यादा महंगा नहీं होना चाहिए, और venue भी अभी देखना है कि दिल्ली में अच्छी जगह मिल जाए।registrations के बारे में भी कुछ आईडिया दीजिएगा कि कैसे मैनेज करें।

- **Dataset says settled:** none
- **Dataset says vague:** "मार्च में कभी", "छोटा सा", "फिलहाल क्लियर नहीं है", "अभी देखना है", "अच्छी जगह", "कुछ आईडिया"
- **BriefReady confirmed:** event_type ("tech fest प्लान कर रहा है"), event_type ("tech fest")
- **BriefReady unclear:** "मार्च में कभी", "200 के आसपास स्टूडेंट्स आएंगे", "बजट तो फिलहाल क्लियर नहीं है", "ज़्यादा महंगा नहీं होना चाहिए", "venue भी अभी देखना है कि दिल्ली में अच्छी जगह मिल जाए", "registrations के बारे में भी कुछ आईडिया दीजिएगा कि कैसे मैनेज करें"

- [x] dataset label right  - [x] BriefReady right  - notes: 

## Row 34 (hi)

> Hi, एक workshop करनी है। बजट 2 लाख है और venue बेंगलुरु में होना चाहिए। हम चाहते हैं कि यह शनिवार को हो, पर रविवार को करना बेहतर रहेगा।

- **Dataset says settled:** event_type, venue, budget
- **Dataset says vague:** none; conflict: "शनिवार को हो" vs "रविवार को करना बेहतर रहेगा"
- **BriefReady confirmed:** event_type ("workshop"), budget ("बजट 2 लाख है")
- **BriefReady unclear:** "बेंगलुरु में होना चाहिए", "शनिवार को हो", "रविवार को करना बेहतर रहेगा"

- [x] dataset label right  - [x] BriefReady right  - notes: Sat-vs-Sun both flagged unclear, not paired as a conflict.

## Row 35 (hi)

> नमस्ते, हमारे कॉलेज का फेयरवेल पार्टी है और हमें कुछ ऐसे आइसब्रेकर गेम्स चाहिए जो स्टूडेंट्स के बीच नॉस्टल्जिया और हाई एनर्जी दोनों ले आएँ। लगभग 200 लड़के-लड़कियां हैं, बजट फिक्स्ड नहीं है बस पिछले साल जैसा अच्छा इंतजाम होना चाहिए।

- **Dataset says settled:** event_type, audience
- **Dataset says vague:** "कुछ ऐसे आइसब्रेकर गेम्स", "पिछले साल जैसा अच्छा इंतजाम"
- **BriefReady confirmed:** audience ("लगभग 200 लड़के-लड़कियां हैं")
- **BriefReady unclear:** "पिछले साल जैसा अच्छा इंतजाम होना चाहिए"

- [x] dataset label right  - [ ] BriefReady right  - notes: Farewell party (event type) not recorded.

## Row 37 (hi)

> दीदी हमें जल्दी से जल्दी एक प्रोडक्ट लॉन्च इवेंट का कोटेशन चाहिए, लगभग 300 गेस्ट्स हैं और हमें दिल्ली में कोई बड़ा venue चाहिए, वैसे हमने सोचा था कि इनडोर होगा पर अब लग रहा है आउटडोर बेहतर रहेगा।

- **Dataset says settled:** event_type, venue, audience
- **Dataset says vague:** "जल्दी से जल्दी", "कोई बड़ा venue"
- **BriefReady confirmed:** event_type ("एक प्रोडक्ट लॉन्च इवेंट का कोटेशन"), audience ("300 गेस्ट्स हैं"), venue ("दिल्ली में कोई बड़ा venue चाहिए")
- **BriefReady unclear:** "जल्दी से", "जल्दी"; conflict: "इनडोर होगा" vs "आउटडोर बेहतर रहेगा"

- [x] dataset label right  - [x] BriefReady right  - notes: Indoor-vs-outdoor conflict caught.

## Row 41 (hi)

> नमस्ते, हमारे NGO के लिए एक workshop रखनी है। 100 लोगों के लिए ₹20,000 का budget है। यह इवेंट 12 मार्च को दिल्ली में होगा। registration process आप संभाल लेंगे?

- **Dataset says settled:** event_type, date, venue, audience, budget
- **Dataset says vague:** none
- **BriefReady confirmed:** event_type ("एक workshop रखनी है"), event_type ("workshop"), audience ("100 लोगों के लिए ₹20,000 का budget है"), audience ("100 लोगों"), budget ("₹20,000 का budget है"), budget ("₹20,000"), date ("12 मार्च को दिल्ली में होगा"), date ("12 मार्च"), registration ("registration process आप संभाल लेंगे")
- **BriefReady unclear:** none

- [x] dataset label right  - [ ] BriefReady right  - notes: Registration confirmed from a question ('आप संभाल लेंगे?'); दिल्ली not recorded as venue.

## Row 43 (hi)

> नमस्ते जी, घर में एक छोटा फंक्शन करना है। बजट और तारीख अभी तय नहीं है, बस आप अपनी services बता दीजिये।

- **Dataset says settled:** none
- **Dataset says vague:** "अपनी services"
- **BriefReady confirmed:** event_type ("घर में एक छोटा फंक्शन करना है")
- **BriefReady unclear:** "तारीख अभी तय नहीं है"

- [ ] dataset label right  - [x] BriefReady right  - notes: Dataset: 'घर में छोटा फंक्शन' does settle the event type.

## Row 53 (hi)

> हेलो, हमें बच्चों के लिए sports day organize करना है। जगह स्कूल ग्राउंड होगी और budget ₹50 हज़ार है। तारीख 10 जनवरी है।

- **Dataset says settled:** event_type, date, venue, budget
- **Dataset says vague:** none
- **BriefReady confirmed:** event_type ("sports day organize"), event_type ("sports day"), venue ("जगह स्कूल ग्राउंड होगी"), budget ("budget ₹50 हज़ार है"), budget ("budget ₹50"), date ("तारीख 10 जनवरी है"), date ("10 जनवरी")
- **BriefReady unclear:** none

- [x] dataset label right  - [x] BriefReady right  - notes: 

## Row 55 (hi)

> हेलो, मुझे अपनी बेटी के लिए एक birthday party करनी है। 15 तारीख को शाम 6 बजे, लगभग 40 बच्चे आएंगे। budget ज़्यादा महंगा नहीं होना चाहिए, पर decoration एकदम royal हो।

- **Dataset says settled:** event_type, date, audience
- **Dataset says vague:** "ज़्यादा महंगा नहीं होना चाहिए", "एकदम royal हो"
- **BriefReady confirmed:** event_type ("अपनी बेटी के लिए एक birthday party"), event_type ("birthday party"), date ("15 तारीख को शाम 6 बजे"), audience ("लगभग 40 बच्चे आएंगे")
- **BriefReady unclear:** "budget ज़्यादा महंगा नहीं होना चाहिए", "decoration एकदम royal हो"

- [x] dataset label right  - [x] BriefReady right  - notes: 

## Row 57 (hi)

> हाय, हमें साओ पाउलो स्टाइल में एक सरप्राइज बर्थडे पार्टी ऑर्गनाइज करनी है अपने दोस्त के लिए जो थोड़ी इंटिमेट हो लेकिन लोकल वाइब्स के साथ। वेन्यू ऐसी होनी चाहिए जो उसकी पर्सनालिटी को रिफ्लेक्ट करे, बस इतना ध्यान रखना कि ज़्यादा महंगा न पड़े।

- **Dataset says settled:** event_type
- **Dataset says vague:** "साओ पाउलो स्टाइल में", "थोड़ी इंटिमेट हो", "लोकल वाइब्स के साथ", "उसकी पर्सनालिटी को रिफ्लेक्ट करे", "ज़्यादा महंगा न पड़े"
- **BriefReady confirmed:** event_type ("सरप्राइज बर्थडे पार्टी ऑर्गनाइज करनी है"), venue ("वेन्यू ऐसी होनी चाहिए जो उसकी पर्सनालिटी को रिफ्लेक्ट करे")
- **BriefReady unclear:** "ज़्यादा महंगा न पड़े"

- [x] dataset label right  - [ ] BriefReady right  - notes: Venue confirmed from a vague wish ('पर्सनालिटी को रिफ्लेक्ट करे').
