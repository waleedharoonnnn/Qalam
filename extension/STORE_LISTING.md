# Chrome Web Store listing

Copy these into the developer dashboard. Before submitting, replace the placeholder links in `web/lib/site.ts` and the rating link in the side panel.

## Name

Qalam — Arabic word explainer

## Summary (131 / 132 characters)

Highlight Arabic on any page to see its meaning, pronunciation, root, pattern and word family. Free and private, made for learners.

## Description

Qalam (قلم, "pen") helps you read real Arabic. Highlight any Arabic word on any web page, click the small ق icon, and the side panel shows you how the word is built.

FOR EVERY WORD
• Meaning in context: Qalam reads the sentence around the word to pick the right reading, and lists other possible readings when a word is ambiguous
• Full tashkeel and academic transliteration (ā ī ū, ʿ, ʾ)
• Pronunciation with your computer's Arabic voice
• The root, with root letters highlighted, and the pattern (wazn) with what it means
• "How it's built": prefixes and suffixes as chips, part of speech, gender, number, plural, and for verbs the form (I–X), present tense, masdar, active participle and a past-tense table
• "Word family": related words from the same root

MORE WAYS TO LEARN
• Select a whole sentence for a natural translation plus every word explained
• Reverse lookup: right-click any word in your own language, press Alt+Q, or type in the toolbar search to find the Arabic word
• Save words with one click and review them with spaced repetition; export to Anki
• Explanations in English, Urdu, Turkish, Indonesian, Malay, French, Spanish and German, plus more in beta
• Beginner, intermediate and advanced levels

MADE FOR
• Quran students: Qalam recognizes Quranic text and gives the classical meaning, noting when it differs from modern use
• Modern Standard Arabic learners reading news, articles and books
• Urdu, Persian and Turkish speakers exploring the Arabic roots of their own vocabulary

FREE AND PRIVATE
• Free, with a generous number of lookups every day. Heavy users can add their own free Groq key for more
• No account, no ads, no tracking
• Only the text you look up (and a few words around it) is sent, with a random ID that isn't linked to you. Saved words stay in your browser
• Open source

Qalam explains words, not verses: for tafsir, please consult scholars.

## Single purpose

Qalam explains Arabic words and sentences that the user selects on a web page (meaning, pronunciation, root, pattern and grammar) and lets the user look up the Arabic for words in other languages.

## Permission justifications

- **storage**: Saves the user's settings, saved words, review schedule, recent results and the random install ID locally.
- **sidePanel**: Shows the explanation of the selected word in Chrome's side panel next to the page.
- **contextMenus**: Adds a "Look up with Qalam" item to the right-click menu for selected text.
- **alarms**: Refreshes the toolbar badge every 30 minutes with the number of saved words due for review.
- **Host permission (Qalam API origin)**: Sends the selected text and a few words of context to Qalam's own server to get the explanation.
- **Optional host permission (api.groq.com)**: Requested only if the user adds their own Groq key, so lookups can go directly to Groq instead of Qalam's server.
- **Content script on all sites**: Detects when the user selects Arabic text on any page to show the small ق icon; it reads only the selection and the words around it, and only when the user acts.

## Data usage answers

- Collects: website content (the text the user selects, sent only when they ask for a lookup). Nothing else.
- Not sold, not used for anything unrelated to the single purpose, not used for creditworthiness or lending.
- Privacy policy URL: `https://<your-app>.vercel.app/privacy`

## Assets checklist

- Icon 128×128: `public/icons/icon-128.png`
- Screenshots 1280×800 (at least one): a news page with the side panel open, a Quranic word with "How it's built" open, a sentence result, the Saved/Review tab
- Small promo tile 440×280 (optional)
