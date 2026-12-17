# Hand check: ghostwriting_brief_eval.csv (Book / ghostwriting, ai mode)

For each row, tick whether the dataset label is right and whether BriefReady is right.

## Row 2 (hinglish)

> Hey writer, I own a textile shop in Surat and want a book on the history of Indian fabrics, needs lots of research but written simply for common people, thoda time lagega koi issue nahi, bas quality acchi honi chahiye.

- **Dataset says settled:** genre, reader
- **Dataset says vague:** "lots of research", "written simply", "common people", "thoda time lagega", "quality acchi honi chahiye"
- **BriefReady confirmed:** genre ("a book on the history of Indian fabrics"), reader ("needs lots of research but written simply for common people")
- **BriefReady unclear:** "thoda time lagega koi issue nahi", "quality acchi honi chahiye"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 14 (hi)

> नमस्ते, मुझे अपनी poetry book publish करनी है। बस thoda editing and structuring chahiye. Budget discuss karenge.

- **Dataset says settled:** genre
- **Dataset says vague:** "thoda"
- **BriefReady confirmed:** genre ("अपनी poetry book publish करनी है"), research ("thoda editing and structuring chahiye")
- **BriefReady unclear:** "Budget discuss karenge", "no date provided for completion or publishing deadline", "the exact nature of editing and structuring is vague without specifics on chapters or outline format"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 16 (en)

> Hello, I am an influencer in Mumbai wanting a self-help book for young women. Something like Rich Dad Poor Dad jaisa but for mental health. Around 45k words, need it very soon. I can pay up to 2 lakh, but maybe less if you are new. Let's discuss.

- **Dataset says settled:** reader, length, budget
- **Dataset says vague:** "Something like Rich Dad Poor Dad jaisa", "very soon", "maybe less if you are new"
- **BriefReady confirmed:** genre ("self-help book for young women"), genre ("self-help"), length ("Around 45k words"), budget ("45k"), budget ("up to 2 lakh, but maybe less if you are new"), budget ("2 lakh")
- **BriefReady unclear:** "Something like", "very soon", "maybe less if you are new"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 20 (hinglish)

> hi, i'm dr. anjali mehta from pune, retired now. want to write a memoir about my time in the government hospital, something like 'Do No Harm' but for indian readers. need it around 40k words, maybe 150 pages? budget is thoda tight, around 1.5 lakh total. can you help? also need it done jaldi, like by march, but no rush actually, take 6 months if needed.

- **Dataset says settled:** genre, reader, length, voice, outline, research, rights, deadline, budget, done
- **Dataset says vague:** "something like 'Do No Harm'", "thoda tight", "jaldi"; conflict: "by march" vs "take 6 months"
- **BriefReady confirmed:** genre ("memoir"), length ("around 40k words"), budget ("40k"), budget ("around 1.5 lakh total"), budget ("1.5 lakh")
- **BriefReady unclear:** "something like", "150 pages", "jaldi", "like by march, but no rush actually, take 6 months if needed"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 26 (en)

> Hi, I'm Dr. Mehta from Pune, retired now. Want to write a memoir about my 30 years in government hospitals, something like 'Do No Harm' but shorter, maybe 150 pages? Need it jaldi, like in 2 months, but also want it very detailed with lots of case studies. My budget is around 1.5 lakh. Can you help?

- **Dataset says settled:** genre, deadline, budget
- **Dataset says vague:** "something like 'Do No Harm'", "shorter", "jaldi", "lots of case studies"; conflict: "in 2 months" vs "very detailed"
- **BriefReady confirmed:** genre ("write a memoir"), genre ("memoir"), deadline ("like in 2 months"), deadline ("in 2 months"), budget ("1.5 lakh")
- **BriefReady unclear:** "something like", "150 pages", "jaldi", "very detailed with lots of case studies"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 34 (en)

> Hi, I'm Dr. Mehta from Pune, retired now. Want to write memoir about my 40 years in medicine, something like 'When Breath Becomes Air' but shorter, maybe 150 pages? Need it in professional tone, jaldi done by March end, but also told my son no rush take 6 months. Budget around 1.5 lakh. You handle research from my old case notes?

- **Dataset says settled:** genre, reader, length, voice, outline, research, rights, deadline, budget, done
- **Dataset says vague:** "something like 'When Breath Becomes Air'", "shorter", "professional tone"; conflict: "jaldi done by March end" vs "no rush take 6 months"
- **BriefReady confirmed:** genre ("memoir about my 40 years in medicine"), genre ("memoir"), genre ("like 'When Breath Becomes Air' but shorter"), budget ("Budget around 1.5 lakh"), research ("You handle research from my old case notes")
- **BriefReady unclear:** "something like", "150 pages", "professional tone", "jaldi"; conflict: "by March end" vs "no rush take 6 months"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 37 (en)

> Hello, I am a writer from Dehradun looking for help to finish my novel, I have half done but need someone to complete it, genre is mystery, total length around 70k words, let's discuss.

- **Dataset says settled:** genre, length
- **Dataset says vague:** "let's discuss"
- **BriefReady confirmed:** done ("help to finish my novel"), genre ("novel"), done ("half done but need someone to complete it"), done ("need someone to complete it"), genre ("genre is mystery, total length around 70k words"), length ("around 70k words"), budget ("70k")
- **BriefReady unclear:** "let's discuss"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 50 (en)

> Hi, I am looking for a writer for a project.

- **Dataset says settled:** none
- **Dataset says vague:** "a project"
- **BriefReady confirmed:** none
- **BriefReady unclear:** none

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 52 (en)

> Hi, I am a small business owner from Indore. I want a company history book for our 25th anniversary. Needs to be around 100 pages and look very premium.

- **Dataset says settled:** genre, length
- **Dataset says vague:** "look very premium"
- **BriefReady confirmed:** genre ("company history book for our 25th anniversary"), length ("around 100 pages")
- **BriefReady unclear:** "very premium"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 69 (en)

> Greetings, I am an NGO staff member working with women entrepreneurs. We need a textbook-style guide on micro-finance in rural India. The reader is specifically rural women, so language must be simple. We have the research data, you just write. Deadline is end of year, budget is 4 rupees per word.

- **Dataset says settled:** reader, outline, research, budget
- **Dataset says vague:** "end of year"
- **BriefReady confirmed:** genre ("textbook-style guide on micro-finance in rural India"), research ("you just write"), deadline ("end of year"), budget ("budget is 4 rupees"), budget ("4 rupees per word")
- **BriefReady unclear:** "textbook-style guide on micro-finance in rural India", "language must be simple"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 75 (en)

> Hello, I run a small coaching center in Jaipur and need a how-to guide for students on cracking engineering entrance exams. Not too long, just the important stuff, written in a professional tone. I don't have an outline yet, so you need to make one. Budget is negotiable, maybe 25k?

- **Dataset says settled:** genre, reader, length, voice, outline, research, rights, deadline, budget, done
- **Dataset says vague:** "Not too long", "just the important stuff"
- **BriefReady confirmed:** genre ("how-to guide for students on cracking engineering entrance exams"), outline ("you need to make one")
- **BriefReady unclear:** "Not too long, just the important stuff", "written in a professional tone", "25k"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 87 (en)

> Hi there, I'm a chef from Kerala planning a cookbook with family recipes. Need it to feel warm and personal, like a grandmother telling stories. Not sure about length, maybe 150 pages? Deadline is flexible, take 6 months, but I need it by March for a launch. Budget is 2 rupees per word.

- **Dataset says settled:** genre, reader, length, voice, outline, research, rights, deadline, budget, done
- **Dataset says vague:** "Not sure about length", "Deadline is flexible"; conflict: "Deadline is flexible, take 6 months" vs "I need it by March"
- **BriefReady confirmed:** genre ("cookbook with family recipes"), genre ("cookbook"), deadline ("by March for a launch"), budget ("Budget is 2 rupees"), budget ("2 rupees per word")
- **BriefReady unclear:** "warm and personal, like a grandmother telling stories", "150 pages"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 96 (hi)

> नमस्ते, मुझे एक cookbook लिखवानी है for traditional Rajasthani food. I want it to be a big book, approx 300 pages. Budget is ₹40,000 and I need it by next month.

- **Dataset says settled:** genre, length, deadline, budget
- **Dataset says vague:** "big book"
- **BriefReady confirmed:** genre ("cookbook लिखवानी है"), genre ("cookbook"), genre ("for traditional Rajasthani food"), length ("approx 300 pages"), budget ("Budget is ₹40,000"), budget ("₹40,000")
- **BriefReady unclear:** "by next month"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 124 (en)

> Namaste, I am a grandmother from Lucknow wanting to write stories for my grandchildren, simple moral stories, maybe 10 stories total, not too long each, can you write this?

- **Dataset says settled:** genre, reader, length
- **Dataset says vague:** "not too long each"
- **BriefReady confirmed:** genre ("simple moral stories")
- **BriefReady unclear:** "simple", "10 stories total", "not too long each", "can you write this", "no budget given"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 141 (hinglish)

> Namaste, main Delhi se hoon aur ek business guide likhwana chahta hoon startup founders ke liye. Length around 60 chapters honi chahiye, par jaldi chahiye within 3 weeks. Budget thoda kam hai, maybe 10k? Please suggest.

- **Dataset says settled:** reader, length, deadline
- **Dataset says vague:** "thoda kam"
- **BriefReady confirmed:** length ("around 60 chapters"), length ("60 chapters honi chahiye"), deadline ("within 3 weeks")
- **BriefReady unclear:** "jaldi", "maybe 10k"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 151 (hinglish)

> Namaste, main Vikram Singh hoon, Delhi se. Mujhe apne startup ki history par ek book likhwani hai, jo entrepreneurs ke liye ho. Length thodi kam rakhein, maybe 200 pages se zyada nahi. Tone professional honi chahiye par story telling jaisi. Mere paas purane notes hain jo main dunga research ke liye. Deadline March end tak chahiye. Budget ke bare mein baat kar lenge baad mein.

- **Dataset says settled:** genre, reader, length, outline, research, deadline
- **Dataset says vague:** "thodi kam", "story telling jaisi", "baat kar lenge baad mein"
- **BriefReady confirmed:** research ("purane notes hain jo main dunga research ke liye"), deadline ("March end tak chahiye")
- **BriefReady unclear:** "maybe 200 pages se zyada nahi", "professional honi chahiye par story telling jaisi", "baad mein"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 153 (hinglish)

> Namaste, main ek chef hu Goa se aur mera cookbook ready hai bas likhne wala chahiye jo recipes ko story banaye, English me hona chahiye par thoda Indian flavor ho, kya aapne pehle cookbook likha hai?

- **Dataset says settled:** genre
- **Dataset says vague:** "thoda Indian flavor ho"
- **BriefReady confirmed:** research ("main ek chef hu Goa se aur mera cookbook ready hai"), done ("cookbook ready hai bas likhne wala chahiye"), voice ("English me hona chahiye par thoda Indian flavor ho")
- **BriefReady unclear:** "kya aapne pehle cookbook likha hai", "no budget amount provided for ghostwriting services"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 170 (en)

> Hey, I'm a tech entrepreneur in Bangalore, need a guide on AI for small business, very basic explanation, no code, just concepts, around 80 pages, need it ASAP.

- **Dataset says settled:** genre, reader, length
- **Dataset says vague:** "very basic explanation", "ASAP"
- **BriefReady confirmed:** genre ("guide on AI for small business"), length ("around 80 pages")
- **BriefReady unclear:** "very basic explanation, no code, just concepts", "ASAP", "Unclear point", "Unclear point"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 177 (hi)

> नमस्ते, मुझे अपनी कंपनी की history पर एक book लिखवानी है। It should be a formal guide for new employees. Budget ₹50,000 तक है and I want it finished by December. Please share your portfolio.

- **Dataset says settled:** genre, reader, deadline, budget
- **Dataset says vague:** none
- **BriefReady confirmed:** genre ("अपनी कंपनी की history पर एक book लिखवानी है"), reader ("formal guide for new employees"), budget ("₹50,000 तक है"), deadline ("finished by December"), done ("Please share your portfolio")
- **BriefReady unclear:** "The style of the book is not specified beyond being formal.", "The desired voice or tone of the book is not specified.", "The outline or chapter plan is not specified.", "Unclear point"

- [ ] dataset label right  - [ ] BriefReady right  - notes:

## Row 191 (en)

> Hi, I'm a fitness coach. I want an ebook on weight loss. Needs to be professional tone. I want it soon.

- **Dataset says settled:** genre, voice
- **Dataset says vague:** "professional tone", "soon"
- **BriefReady confirmed:** genre ("ebook on weight loss")
- **BriefReady unclear:** "professional tone", "soon", "Unclear point", "Unclear point"

- [ ] dataset label right  - [ ] BriefReady right  - notes:
