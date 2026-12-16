# Hand check: book_inq_hindi.csv (Book / ghostwriting, ai mode)

For each row, tick whether the dataset label is right and whether BriefReady is right.

## Row 4 (hi)

> हाय, मुझे एक ebook लिखवानी है self-help टॉपिक पर। मुझे समझ नहीं आ रहा कि क्या लिखना है पर कुछ अच्छा सा होना चाहिए। आप ही सब देख लीजिये और बताइए कितना लेंगे।

- **Dataset says settled:** genre
- **Dataset says vague:** "क्या लिखना है", "कुछ अच्छा सा", "सब देख लीजिये"
- **BriefReady confirmed:** genre ("self-help टॉपिक पर"), genre ("self-help")
- **BriefReady unclear:** "कुछ अच्छा सा होना चाहिए", "कितना लेंगे"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 6 (hi)

> नमस्ते, मैं राहुल हूँ, दिल्ली से एक रिटायर्ड टीचर। मुझे अपनी लाइफ स्टोरी पर एक memoir लिखवाना है, कुछ ऐसा जो इमोशनल लगे ज़्यदा लंबा नहो। बजट शायद 40,000 रुपये होगा और मुझे जल्दी चाहिए, लेकिन साथ ही मैं चाहता हूँ कि आप इस पर दो साल काम करें ताकि यह परफेक्ट बने।

- **Dataset says settled:** genre, research
- **Dataset says vague:** "कुछ ऐसा", "इमोशनल लगे", "ज़्यदा लंबा नहो", "शायद", "जल्दी", "परफेक्ट बने"; conflict: "मुझे जल्दी चाहिए" vs "दो साल काम करें"
- **BriefReady confirmed:** genre ("memoir"), budget ("40,000 रुपये")
- **BriefReady unclear:** "शायद 40,000 रुपये होगा", "जल्दी चाहिए", "दो साल काम करें ताकि यह परफेक्ट बने"; conflict: "जल्दी चाहिए" vs "दो साल काम करें ताकि यह परफेक्ट बने"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 10 (hi)

> हेलो, मुझे अपनी लाइफ स्टोरी पर एक memoir लिखवाना है। कुछ ऐसा हो जैसा 'Wings of Fire' है, बस थोड़ा छोटा। बजट करीब ₹50,000 है और मुझे ये अगले महीने तक चाहिए। क्या आप कर लेंगे?

- **Dataset says settled:** genre, budget
- **Dataset says vague:** "थोड़ा छोटा", "अगले महीने तक"
- **BriefReady confirmed:** genre ("अपनी लाइफ स्टोरी पर एक memoir लिखवाना है"), genre ("memoir"), budget ("₹50,000 है"), budget ("₹50,000"), deadline ("अगले महीने तक चाहिए")
- **BriefReady unclear:** none

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 12 (hi)

> नमस्ते, मैं पुणे से एक रिटायर्ड टीचर हूं और अपनी जीवन गाथा (memoir) लिखवाना चाहता हूं जो बहुत इमोशनल हो लेकिन ज़्यादा लंबा नह हो, शायद 100 पेज के आसपास। बजट लगभग 40 हज़ार रुपये है और मुझे यह काम जल्दी चाहिए, पर आप बताएं कि प्रोफेशनल लेखक कितना समय लेगा? संदर्भ के लिए 'एग्जामिनर' जैसी स्टाइल रखनी है।

- **Dataset says settled:** genre, length, voice, budget
- **Dataset says vague:** "जल्दी"
- **BriefReady confirmed:** genre ("अपनी जीवन गाथा (memoir) लिखवाना चाहता हूं"), genre ("memoir"), budget ("40 हज़ार रुपये है")
- **BriefReady unclear:** "शायद 100 पेज के आसपास", "काम जल्दी चाहिए", "प्रोफेशनल लेखक कितना समय लेगा", "एग्जामिनर' जैसी स्टाइल रखनी है"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 15 (hi)

> नमस्ते, मैं कोलकाता से एक छोटे बिजनेस का मालिक हूँ और रेसिपीज़ पर एक कुकबुक लिखवाना चाहता हूँ जो पारंपरिक बंगाली खाने पर हो। मुझे यह बिल्कुल नहीं चाहिए कि इसमें कोई स्टोरीटेलिंग हो, सीधी रेसिपी होनी चाहिए, लेकिन साथ ही हर डिश के पीछे एक इमोशनल कहानी भी जुड़ी होनी चाहिए ताकि पाठक कनेक्ट कर सकें। बजट 25,000 रुपये है और जल्दी चाहिए।

- **Dataset says settled:** genre, budget
- **Dataset says vague:** "जल्दी चाहिए"; conflict: "मुझे यह बिल्कुल नहीं चाहिए कि इसमें कोई स्टोरीटेलिंग हो" vs "हर डिश के पीछे एक इमोशनल कहानी भी जुड़ी होनी चाहिए"
- **BriefReady confirmed:** research ("पारंपरिक बंगाली खाने पर हो"), voice ("इसमें कोई स्टोरीटेलिंग हो, सीधी रेसिपी होनी चाहिए"), voice ("हर डिश के पीछे एक इमोशनल कहानी भी जुड़ी होनी चाहिए ताकि पाठक कनेक्ट कर सकें"), budget ("बजट 25,000 रुपये है")
- **BriefReady unclear:** "जल्दी चाहिए", "The client wants recipes but also emotional stories behind dishes, which is vague about how to balance them in the voice and outline without specific chapter plan options provided in the prompt instructions for this slot. Wait, the prompt says for books: outline (Chapter plan; one of a few options). The user didn't give options. I'll treat outline as unclear because no specific chapter plan was given. Actually the user said"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 18 (hi)

> हेल्लो, मुझे अपनी कुकिंग रेसिपीज़ की एक cookbook बनवानी है। क्या आप ghostwriter हैं? मुझे बस एक अच्छी किताब चाहिए।

- **Dataset says settled:** genre
- **Dataset says vague:** "बस एक अच्छी किताब चाहिए"
- **BriefReady confirmed:** genre ("cookbook"), done ("एक अच्छी किताब")
- **BriefReady unclear:** "एक अच्छी किताब"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 19 (hi)

> भाई, मुझे एक self-help बुक लिखनी है। मुझे नहीं पता कितने शब्द होंगे पर शायद 1 लाख के आसपास। बजट करीब डेढ़ लाख है और मुझे अगले महीने तक पूरा काम चाहिए।

- **Dataset says settled:** genre, length, deadline, budget
- **Dataset says vague:** none
- **BriefReady confirmed:** genre ("self-help"), budget ("बजट करीब डेढ़ लाख है"), deadline ("अगले महीने तक पूरा काम चाहिए")
- **BriefReady unclear:** "शायद 1 लाख के आसपास"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 26 (hi)

> नमस्ते, मैं जयपुर से हूं और बच्चों के लिए एक पिक्चर बुक लिखवानी है जिसमें जानवरों की कहानियां हों, कुछ ऐसा जादुई जो बच्चे बार-बार पढ़ें। कुल मिलाकर 10 चैप्टर होने चाहिए और हर चैप्टर में इमेज डिस्क्रिप्शन भी आप ही देंगे। पैमेंट 50 हजार रुपये फिक्स है, पर मुझे यह सुनिश्चित करना है कि भाषा हिंदी में हो पर कुछ इंग्लिश वर्ड्स भी हों जैसे 'फ्रेंडशिप' या 'एडवेंचर'।

- **Dataset says settled:** genre, reader, length, budget
- **Dataset says vague:** "कुछ ऐसा जादुई"
- **BriefReady confirmed:** genre ("बच्चों के लिए एक पिक्चर बुक लिखवानी है"), genre ("जिसमें जानवरों की कहानियां हो"), length ("कुल मिलाकर 10 चैप्टर होने चाहिए"), budget ("50 हजार रुपये फिक्स है")
- **BriefReady unclear:** "कुछ ऐसा जादुई जो बच्चे बार-बार पढ़ें", "भाषा हिंदी में हो पर कुछ इंग्लिश वर्ड्स भी हों जैसे 'फ्रेंडशिप' या 'एडवेंचर"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 28 (hi)

> सुनिए, मुझे अपने स्टार्टअप के लिए एक business guide लिखनी है जो Amazon पर जाएगी। मुझे बहुत प्रोफेशनल काम चाहिए पर ज़्यादा लंबा नहीं होना चाहिए, लगभग 20-30 पेज का PDF। हाँ, मुझे ये एकदम डिटेल में चाहिए पर छोटा भी रखना है।

- **Dataset says settled:** genre, length, done
- **Dataset says vague:** "बहुत प्रोफेशनल", "ज़्यादा लंबा नहीं", "एकदम डिटेल में", "छोटा भी रखना है"; conflict: "एकदम डिटेल में चाहिए" vs "छोटा भी रखना है"
- **BriefReady confirmed:** length ("30 पेज")
- **BriefReady unclear:** "एकदम डिटेल में चाहिए पर छोटा भी रखना है", "बहुत प्रोफेशनल काम चाहिए पर छोटा भी रखना है।"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 29 (hi)

> देखिए, मुझे अपनी कंपनी की हिस्ट्री पर एक गाइड चाहिए जो हमारे क्लाइंट्स को देंगे, इसमें हमारी शुरुआत से लेकर आज तक का सफर होना चाहिए। बजट तो मैं 25,000 रुपये ही दे सकता हूं क्योंकि स्टार्टअप है, पर चाहिए बहुत प्रीमियम क्वालिटी और कम से कम 200 पेज की बुक। यह काम कल तक शुरू हो जाना चाहिए वरना हमारा प्रेजेंटेशन रुक जाएगा, हालांकि शायद हम डेटा देने में थोड़ा लेट कर दें।

- **Dataset says settled:** genre, reader, length, research, deadline, budget
- **Dataset says vague:** "बहुत प्रीमियम क्वालिटी", "थोड़ा लेट"
- **BriefReady confirmed:** budget ("25,000 रुपये ही दे सकता हूं"), length ("कम से कम 200 पेज की बुक"), length ("200 पेज"), deadline ("कल तक शुरू हो जाना चाहिए")
- **BriefReady unclear:** "बहुत प्रीमियम क्वालिटी", "शायद हम डेटा देने में थोड़ा लेट कर दें"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 32 (hi)

> सुनिए, मैं एक स्टूडेंट हूँ और मुझे एक गाइड लिखवानी है जो कॉलेज के बच्चों के लिए हो, टोन बहुत कैजुअल और फनी होनी चाहिए पर साथ ही इसमें गंभीर डेटा भी होना चाहिए। रेफरेंस के लिए 'Rich Dad Poor Dad' जैसी वाइब चाहिए, पैसों की दिक्कत है तो शायद 5 हज़ार ही दे पाऊंगा, आप बताइए क्या बन सकता है।

- **Dataset says settled:** genre, reader, voice, budget
- **Dataset says vague:** "बहुत कैजुअल और फनी", "गंभीर डेटा", "जैसी वाइब"
- **BriefReady confirmed:** genre ("एक गाइड लिखवानी है"), reader ("कॉलेज के बच्चों के लिए हो")
- **BriefReady unclear:** "टोन बहुत कैजुअल और फनी होनी चाहिए पर साथ ही इसमें गंभीर डेटा भी होना चाहिए", "Rich Dad Poor Dad' जैसी वाइब चाहिए", "शायद 5 हज़ार ही दे पाऊंगा", "Unclear point", "Unclear point"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 33 (hi)

> जी नमस्ते, मुझे अपनी दादी की रेसिपीज़ का एक cookbook तैयार करवाना है। मुझे ये किताब बहुत छोटी रखनी है, लेकिन इसमें कम से कम 200 रेसिपीज़ होनी चाहिए। आप बताइये क्या ये संभव है?

- **Dataset says settled:** genre
- **Dataset says vague:** "बहुत छोटी"
- **BriefReady confirmed:** research ("दादी की रेसिपीज़ का एक cookbook"), genre ("cookbook")
- **BriefReady unclear:** "बहुत छोटी रखनी है", "कम से कम 200 रेसिपीज़ होनी चाहिए", "आप बताइये क्या ये संभव है"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 34 (hi)

> हेलो, मुझे एक कविता संग्रह (poetry collection) बनवाना है। मुझे समझ नहीं आ रहा कि शुरू कैसे करूँ, बस कुछ ऐसा जो लोगों को पसंद आये। आप बताइये कि क्या करना होगा।

- **Dataset says settled:** genre
- **Dataset says vague:** "बस कुछ ऐसा", "लोगों को पसंद आये"
- **BriefReady confirmed:** genre ("कविता संग्रह"), genre ("poetry collection")
- **BriefReady unclear:** "कुछ ऐसा जो लोगों को पसंद आये"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 35 (hi)

> नमस्ते, मैं रिटायर्ड बैंकर हूं और अपनी लाइफ स्टोरी लिखवाना चाहता हूं, कुछ ऐसा जो प्रोफेशनल लगे पर ज़्यादा लंबा नहो। बजट लगभग 50 हज़ार रुपये है और मुझेebook की फॉर्मेट में PDF चाहिए, पर शायद हम बाद में प्रिंट भी करवा लें।

- **Dataset says settled:** genre, budget, done
- **Dataset says vague:** "कुछ ऐसा जो प्रोफेशनल लगे", "ज़्यादा लंबा नहो", "शायद"
- **BriefReady confirmed:** budget ("बजट लगभग 50 हज़ार रुपये है"), done ("ebook की फॉर्मेट में PDF चाहिए"), done ("शायद हम बाद में प्रिंट भी करवा लें")
- **BriefReady unclear:** none

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 37 (hi)

> नमस्ते, मुझे अपने बिजनेस के लिए एक लॉन्ग गाइड लिखवानी है. मुझे ये बहुत जल्दी चाहिए पर क्वालिटी से समझौता नहीं होना चाहिए. बजट करीब 15 हज़ार है, पर मुझे बहुत ज़्यादा कंटेंट चाहिए.

- **Dataset says settled:** genre, budget
- **Dataset says vague:** "बहुत जल्दी", "क्वालिटी से समझौता नहीं होना चाहिए", "बहुत ज़्यादा कंटेंट"
- **BriefReady confirmed:** budget ("बजट करीब 15 हज़ार है")
- **BriefReady unclear:** "एक लॉन्ग गाइड", "बहुत जल्दी चाहिए", "बहुत ज़्यादा कंटेंट चाहिए"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 41 (hi)

> सुनिए, मुझे अपने बच्चों के लिए एक picture book लिखवानी है। थीम कुछ वैसी ही होनी चाहिए जैसी 'The Very Hungry Caterpillar' में है। बस 10-12 पेज की गाइड जैसी किताब हो। क्या आप यह कर सकते हैं?

- **Dataset says settled:** genre, reader, length
- **Dataset says vague:** "कुछ वैसी ही", "गाइड जैसी"
- **BriefReady confirmed:** research ("The Very Hungry Caterpillar' में है"), length ("10-12 पेज की गाइड जैसी किताब हो"), length ("12 पेज")
- **BriefReady unclear:** "थीम कुछ वैसी ही होनी चाहिए जैसी 'The Very Hungry Caterpillar' में है", "क्या आप यह कर सकते हैं"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 43 (hi)

> हेलो, मुझे मेरी लाइफ स्टोरी पर एक memoir लिखवाना है। कुछ ऐसा होना चाहिए जैसा 'Wings of Fire' है, पर ज़्यादा लंबा नहीं। बजट लगभग 40 हज़ार है, बताइये आप कर पाएंगे?

- **Dataset says settled:** genre, voice, budget
- **Dataset says vague:** "कुछ ऐसा", "ज़्यादा लंबा नहीं"
- **BriefReady confirmed:** genre ("मुझे मेरी लाइफ स्टोरी पर एक memoir लिखवाना है"), genre ("memoir"), budget ("बजट लगभग 40 हज़ार है")
- **BriefReady unclear:** "Wings of Fire' है", "ज़्यादा लंबा नहीं"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 53 (hi)

> हेलो, मुझे एक cookbook लिखवानी है जिसमें सिर्फ बंगाली रेसिपीज़ हों। मुझे बस एक प्रोफेशनल राइटर चाहिए जो यह काम कर सके।

- **Dataset says settled:** genre
- **Dataset says vague:** "प्रोफेशनल राइटर"
- **BriefReady confirmed:** genre ("एक cookbook लिखवानी है"), genre ("cookbook")
- **BriefReady unclear:** none

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 55 (hi)

> मेरी दादी 70 साल की हैं और उन्हें अपने रेसिपी और संघर्ष की कहानी Amazon पर बेचनी है, वो कहती हैं कि किताब बहुत मोटी नहीं होनी चाहिए बस 100 पेज से कम हो। हमारे पास अभी कोई फंड नहीं है शायद बाद में पेमेंट करें, पर आपको आज ही ड्राफ्ट शुरू कर देना चाहिए।

- **Dataset says settled:** genre, length
- **Dataset says vague:** "शायद बाद में पेमेंट करें"
- **BriefReady confirmed:** length ("100 पेज से कम हो")
- **BriefReady unclear:** "70 साल की हैं और उन्हें अपने रेसिपी और संघर्ष की कहानी Amazon पर बेचनी है", "अभी कोई फंड नहीं है शायद बाद में पेमेंट करें", "आज ही ड्राफ्ट शुरू कर देना चाहिए", "दादी 70 साल की हैं और उन्हें अपनी कहानी बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी है Amazon पर बेचनी haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni haiAmazon par bechni hainhaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihaihai</arg_value>"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 57 (hi)

> नमस्ते, मैं पुणे से एक स्टार्टअप फाउंडर हूं और मुझे अपनी कंपनी की हिस्ट्री पर एक ebook लिखवानी है, कुछ ऐसा जो प्रोफेशनल लगे लेकिन ज़्यादा लंबा नहो। बजट लगभग 45 हज़ार रुपये है और मुझे यह काम जल्दी चाहिए, शायद अगले महीने तक। क्या आप डेढ़ लाख शब्दों की एक विस्तृत गाइड भी इसी बजट में लिख सकते हैं? वैसे मुझे बस 50 पेज की PDF चाहिए।

- **Dataset says settled:** genre, length, deadline, budget
- **Dataset says vague:** "प्रोफेशनल लगे", "ज़्यादा लंबा नहो", "जल्दी चाहिए"; conflict: "डेढ़ लाख शब्दों की एक विस्तृत गाइड" vs "बस 50 पेज की PDF"
- **BriefReady confirmed:** genre ("अपनी कंपनी की हिस्ट्री पर एक ebook"), budget ("बजट लगभग 45 हज़ार रुपये है"), deadline ("शायद अगले महीने तक")
- **BriefReady unclear:** "जल्दी", "डेढ़ लाख शब्दों की एक विस्तृत गाइड", "बस 50 पेज की PDF चाहिए"; conflict: "डेढ़ लाख शब्दों की एक विस्तृत गाइड" vs "बस 50 पेज की PDF चाहिए"; "बजट लगभग 45 हज़ार रुपये है" vs "डेढ़ लाख शब्दों की एक विस्तृत गाइड भी इसी बजट में लिख सकते हैं"

- [ ] dataset label right  - [ ] BriefReady right  - notes:
