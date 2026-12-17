# Hand check: ghostwriting_brief_eval.csv (Book / ghostwriting, ai mode)

**Tally: dataset label right 13/20, BriefReady right 8/20.** First pass by an AI assistant, reviewed by Heet.

For each row, tick whether the dataset label is right and whether BriefReady is right.

## Row 2 (hinglish)

> Hey writer, I own a textile shop in Surat and want a book on the history of Indian fabrics, needs lots of research but written simply for common people, thoda time lagega koi issue nahi, bas quality acchi honi chahiye.

- **Dataset says settled:** genre, reader
- **Dataset says vague:** "lots of research", "written simply", "common people", "thoda time lagega", "quality acchi honi chahiye"
- **BriefReady confirmed:** genre ("a book on the history of Indian fabrics"), research ("needs lots of research but written simply for common people"), reader ("written simply for common people")
- **BriefReady unclear:** ", bas quality acchi honi chahiye"

- [x] dataset label right  - [ ] BriefReady right  - notes: 'needs lots of research' taken as source material the client provides.

## Row 14 (hi)

> नमस्ते, मुझे अपनी poetry book publish करनी है। बस thoda editing and structuring chahiye. Budget discuss karenge.

- **Dataset says settled:** genre
- **Dataset says vague:** "thoda"
- **BriefReady confirmed:** done ("poetry book publish")
- **BriefReady unclear:** "Budget discuss karenge"

- [x] dataset label right  - [ ] BriefReady right  - notes: 'poetry book publish' filed as definition of done; poetry genre not recorded.

## Row 16 (en)

> Hello, I am an influencer in Mumbai wanting a self-help book for young women. Something like Rich Dad Poor Dad jaisa but for mental health. Around 45k words, need it very soon. I can pay up to 2 lakh, but maybe less if you are new. Let's discuss.

- **Dataset says settled:** reader, length, budget
- **Dataset says vague:** "Something like Rich Dad Poor Dad jaisa", "very soon", "maybe less if you are new"
- **BriefReady confirmed:** genre ("self-help book"), genre ("self-help"), reader ("young women"), length ("Around 45k words"), length ("45k words"), budget ("2 lakh")
- **BriefReady unclear:** "Something like", "very soon"

- [ ] dataset label right  - [x] BriefReady right  - notes: Dataset: genre (self-help) is settled but not listed. BriefReady read 45k words as length (word-count bug fixed).

## Row 20 (hinglish)

> hi, i'm dr. anjali mehta from pune, retired now. want to write a memoir about my time in the government hospital, something like 'Do No Harm' but for indian readers. need it around 40k words, maybe 150 pages? budget is thoda tight, around 1.5 lakh total. can you help? also need it done jaldi, like by march, but no rush actually, take 6 months if needed.

- **Dataset says settled:** genre, reader, length, voice, outline, research, rights, deadline, budget, done
- **Dataset says vague:** "something like 'Do No Harm'", "thoda tight", "jaldi"; conflict: "by march" vs "take 6 months"
- **BriefReady confirmed:** genre ("memoir"), length ("around 40k words"), budget ("1.5 lakh")
- **BriefReady unclear:** "something like", "150 pages", "jaldi", "like by march, but no rush actually, take 6 months if needed"

- [ ] dataset label right  - [x] BriefReady right  - notes: Dataset lists every decision as settled. BriefReady flagged the March vs 6 months pull and the hedged 150 pages.

## Row 26 (en)

> Hi, I'm Dr. Mehta from Pune, retired now. Want to write a memoir about my 30 years in government hospitals, something like 'Do No Harm' but shorter, maybe 150 pages? Need it jaldi, like in 2 months, but also want it very detailed with lots of case studies. My budget is around 1.5 lakh. Can you help?

- **Dataset says settled:** genre, deadline, budget
- **Dataset says vague:** "something like 'Do No Harm'", "shorter", "jaldi", "lots of case studies"; conflict: "in 2 months" vs "very detailed"
- **BriefReady confirmed:** genre ("memoir about my 30 years in government hospitals"), genre ("memoir"), genre ("something like 'Do No Harm' but shorter"), deadline ("like in 2 months"), deadline ("in 2 months"), budget ("My budget is around 1.5 lakh"), budget ("1.5 lakh")
- **BriefReady unclear:** "something like", "150 pages", "jaldi"

- [x] dataset label right  - [ ] BriefReady right  - notes: A reference book ('like Do No Harm') filed as genre; 2 months vs very detailed conflict missed.

## Row 34 (en)

> Hi, I'm Dr. Mehta from Pune, retired now. Want to write memoir about my 40 years in medicine, something like 'When Breath Becomes Air' but shorter, maybe 150 pages? Need it in professional tone, jaldi done by March end, but also told my son no rush take 6 months. Budget around 1.5 lakh. You handle research from my old case notes?

- **Dataset says settled:** genre, reader, length, voice, outline, research, rights, deadline, budget, done
- **Dataset says vague:** "something like 'When Breath Becomes Air'", "shorter", "professional tone"; conflict: "jaldi done by March end" vs "no rush take 6 months"
- **BriefReady confirmed:** genre ("memoir about my 40 years in medicine"), genre ("memoir"), deadline ("by March end"), budget ("1.5 lakh"), research ("You handle research from my old case notes")
- **BriefReady unclear:** "something like", "150 pages", "professional", "jaldi done by March end, but also told my son no rush take 6 months", "Budget around 1.5 lakh"

- [ ] dataset label right  - [ ] BriefReady right  - notes: Dataset lists every decision as settled. BriefReady: 'by March end' confirmed while also flagged against 'no rush take 6 months'.

## Row 37 (en)

> Hello, I am a writer from Dehradun looking for help to finish my novel, I have half done but need someone to complete it, genre is mystery, total length around 70k words, let's discuss.

- **Dataset says settled:** genre, length
- **Dataset says vague:** "let's discuss"
- **BriefReady confirmed:** genre ("novel"), done ("half done but need someone to complete it"), done ("need someone to complete it"), length ("around 70k words")
- **BriefReady unclear:** "let's discuss"

- [x] dataset label right  - [x] BriefReady right  - notes: 

## Row 50 (en)

> Hi, I am looking for a writer for a project.

- **Dataset says settled:** none
- **Dataset says vague:** "a project"
- **BriefReady confirmed:** none
- **BriefReady unclear:** "I am looking for a writer for a project"

- [x] dataset label right  - [x] BriefReady right  - notes: 

## Row 52 (en)

> Hi, I am a small business owner from Indore. I want a company history book for our 25th anniversary. Needs to be around 100 pages and look very premium.

- **Dataset says settled:** genre, length
- **Dataset says vague:** "look very premium"
- **BriefReady confirmed:** genre ("company history book"), length ("around 100 pages")
- **BriefReady unclear:** "very premium", "no date given for delivery or anniversary event."

- [x] dataset label right  - [ ] BriefReady right  - notes: Facts right; wrong only for an unquoted note ('no date given…'), dropped after this run.

## Row 69 (en)

> Greetings, I am an NGO staff member working with women entrepreneurs. We need a textbook-style guide on micro-finance in rural India. The reader is specifically rural women, so language must be simple. We have the research data, you just write. Deadline is end of year, budget is 4 rupees per word.

- **Dataset says settled:** reader, outline, research, budget
- **Dataset says vague:** "end of year"
- **BriefReady confirmed:** genre ("textbook-style guide on micro-finance in rural India"), reader ("The reader is specifically rural women, so language must be simple"), research ("We have the research data, you just write"), deadline ("end of year"), budget ("budget is 4 rupees")
- **BriefReady unclear:** "simple"

- [ ] dataset label right  - [x] BriefReady right  - notes: Dataset: genre not listed although stated.

## Row 75 (en)

> Hello, I run a small coaching center in Jaipur and need a how-to guide for students on cracking engineering entrance exams. Not too long, just the important stuff, written in a professional tone. I don't have an outline yet, so you need to make one. Budget is negotiable, maybe 25k?

- **Dataset says settled:** genre, reader, length, voice, outline, research, rights, deadline, budget, done
- **Dataset says vague:** "Not too long", "just the important stuff"
- **BriefReady confirmed:** genre ("how-to guide for students on cracking engineering entrance exams"), outline ("you need to make one")
- **BriefReady unclear:** "Not too long", "professional", "25k"

- [ ] dataset label right  - [x] BriefReady right  - notes: Dataset lists every decision as settled.

## Row 87 (en)

> Hi there, I'm a chef from Kerala planning a cookbook with family recipes. Need it to feel warm and personal, like a grandmother telling stories. Not sure about length, maybe 150 pages? Deadline is flexible, take 6 months, but I need it by March for a launch. Budget is 2 rupees per word.

- **Dataset says settled:** genre, reader, length, voice, outline, research, rights, deadline, budget, done
- **Dataset says vague:** "Not sure about length", "Deadline is flexible"; conflict: "Deadline is flexible, take 6 months" vs "I need it by March"
- **BriefReady confirmed:** genre ("cookbook with family recipes"), genre ("cookbook"), voice ("like a grandmother telling stories")
- **BriefReady unclear:** "150 pages", "take 6 months", "by March for a launch", "2 rupees per word"

- [ ] dataset label right  - [ ] BriefReady right  - notes: Dataset lists every decision as settled. BriefReady: '2 rupees per word' left unclear although it is an exact rate.

## Row 96 (hi)

> नमस्ते, मुझे एक cookbook लिखवानी है for traditional Rajasthani food. I want it to be a big book, approx 300 pages. Budget is ₹40,000 and I need it by next month.

- **Dataset says settled:** genre, length, deadline, budget
- **Dataset says vague:** "big book"
- **BriefReady confirmed:** genre ("cookbook लिखवानी है"), genre ("traditional Rajasthani food"), length ("approx 300 pages"), budget ("₹40,000")
- **BriefReady unclear:** "by next month", "The style of the book is not specified beyond being a cookbook for traditional food, lacking voice/sample details or chapter plan specifics. However no explicit vague word given. Actually no unclear point needed if nothing vague? Wait 'big book' is vague but length is settled by number. No other vague words. So only confirmed points."

- [x] dataset label right  - [ ] BriefReady right  - notes: Facts right; wrong only for leaked model reasoning, dropped after this run.

## Row 124 (en)

> Namaste, I am a grandmother from Lucknow wanting to write stories for my grandchildren, simple moral stories, maybe 10 stories total, not too long each, can you write this?

- **Dataset says settled:** genre, reader, length
- **Dataset says vague:** "not too long each"
- **BriefReady confirmed:** none
- **BriefReady unclear:** "simple", "10 stories total", "not too long", "no deadline given", "no budget given", "no delivery date given for the stories", "no payment amount mentioned", "no source material provided by client yet, but client is asking if freelancer can write it from scratch or needs inputs? Wait, rule says do not list missing info as points, instead write questions for checklist slots. So questions only."

- [x] dataset label right  - [ ] BriefReady right  - notes: Moral stories for grandchildren (genre, reader) not recorded; unquoted notes.

## Row 141 (hinglish)

> Namaste, main Delhi se hoon aur ek business guide likhwana chahta hoon startup founders ke liye. Length around 60 chapters honi chahiye, par jaldi chahiye within 3 weeks. Budget thoda kam hai, maybe 10k? Please suggest.

- **Dataset says settled:** reader, length, deadline
- **Dataset says vague:** "thoda kam"
- **BriefReady confirmed:** length ("Length around 60 chapters honi chahiye")
- **BriefReady unclear:** "jaldi", "within 3 weeks", "maybe 10k", "thoda kam budget means vague amount even though maybe 10k is mentioned as a guess; also no currency confirmed and no confirmation it is final or max/min. The phrase thoda kam itself is vague. However maybe 10k is a number but hedged with maybe. Need to treat the amount as unclear because of hedging. But the instruction says quantities without numbers are unclear; here we have a number but hedged. Let's mark the budget quote as unclear because of", "thoda kam budget is vague and maybe 10k is uncertain; need to clarify if this is max or expected and currency. Since maybe 10k has a number but is hedged, treat as unclear per rules on hedged statements. Actually rule says quantities without numbers are unclear, but here there is a number with maybe. Let's output unclear for the budget phrase due to hedging and vagueness. But we already have a confirmed point for maybe 10k? The instruction says label confirmed only for things explicitly stated: amount, number of people, etc."

- [ ] dataset label right  - [ ] BriefReady right  - notes: Dataset: genre not listed although stated. BriefReady: 'within 3 weeks' left unclear; leaked model reasoning.

## Row 151 (hinglish)

> Namaste, main Vikram Singh hoon, Delhi se. Mujhe apne startup ki history par ek book likhwani hai, jo entrepreneurs ke liye ho. Length thodi kam rakhein, maybe 200 pages se zyada nahi. Tone professional honi chahiye par story telling jaisi. Mere paas purane notes hain jo main dunga research ke liye. Deadline March end tak chahiye. Budget ke bare mein baat kar lenge baad mein.

- **Dataset says settled:** genre, reader, length, outline, research, deadline
- **Dataset says vague:** "thodi kam", "story telling jaisi", "baat kar lenge baad mein"
- **BriefReady confirmed:** genre ("book likhwani hai"), reader ("entrepreneurs ke liye ho"), research ("purane notes hain jo main dunga research ke liye")
- **BriefReady unclear:** "maybe 200 pages se zyada nahi", "professional", "March end tak chahiye", "Budget ke bare mein baat kar lenge baad mein"

- [x] dataset label right  - [x] BriefReady right  - notes: 'March end tak' left unclear: cautious, acceptable.

## Row 153 (hinglish)

> Namaste, main ek chef hu Goa se aur mera cookbook ready hai bas likhne wala chahiye jo recipes ko story banaye, English me hona chahiye par thoda Indian flavor ho, kya aapne pehle cookbook likha hai?

- **Dataset says settled:** genre
- **Dataset says vague:** "thoda Indian flavor ho"
- **BriefReady confirmed:** none
- **BriefReady unclear:** "kya aapne pehle cookbook likha hai"

- [x] dataset label right  - [ ] BriefReady right  - notes: Cookbook genre and 'English me' voice not recorded.

## Row 170 (en)

> Hey, I'm a tech entrepreneur in Bangalore, need a guide on AI for small business, very basic explanation, no code, just concepts, around 80 pages, need it ASAP.

- **Dataset says settled:** genre, reader, length
- **Dataset says vague:** "very basic explanation", "ASAP"
- **BriefReady confirmed:** genre ("guide on AI for small business"), done ("no code, just concepts"), length ("around 80 pages")
- **BriefReady unclear:** "very basic explanation, no code, just concepts", "ASAP", "no budget mentioned"

- [x] dataset label right  - [ ] BriefReady right  - notes: 'no code, just concepts' filed as definition of done; an unquoted note.

## Row 177 (hi)

> नमस्ते, मुझे अपनी कंपनी की history पर एक book लिखवानी है। It should be a formal guide for new employees. Budget ₹50,000 तक है and I want it finished by December. Please share your portfolio.

- **Dataset says settled:** genre, reader, deadline, budget
- **Dataset says vague:** none
- **BriefReady confirmed:** genre ("अपनी कंपनी की history पर एक book लिखवानी है"), reader ("formal guide for new employees"), budget ("Budget ₹50,000 तक है"), deadline ("finished by December")
- **BriefReady unclear:** "The style and tone of the book are not fully defined beyond being formal."

- [x] dataset label right  - [ ] BriefReady right  - notes: Facts right; wrong only for an unquoted note, dropped after this run.

## Row 191 (en)

> Hi, I'm a fitness coach. I want an ebook on weight loss. Needs to be professional tone. I want it soon.

- **Dataset says settled:** genre, voice
- **Dataset says vague:** "professional tone", "soon"
- **BriefReady confirmed:** genre ("ebook on weight loss")
- **BriefReady unclear:** "professional tone", "soon"

- [x] dataset label right  - [x] BriefReady right  - notes: 
