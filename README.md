# LunaCare: menstrual health learning site

A website that explains periods in plain language for first-time learners. It has learning pages, a product guide and a chatbot that answers common questions. The site's logo uses the project's other name, LunaFlow.

![LunaCare home page](docs/home.png)

- **Live demo:** https://luna-flow-smoky.vercel.app
- **LunaCare Community:** the project's anonymous Q&A space, in [its own repo](https://github.com/RohandJoel/Luna-Care-Community-) with [its own live demo](https://lunacare-community.vercel.app/)

## What it does

- **Learn:** articles on the menstrual cycle, hygiene, disorders, cravings and talking to children about periods, plus an exercise page.
- **Compare products:** guides to pads, tampons, menstrual cups and period panties.
- **Ask:** a chat assistant on the home page.
- **Track:** a link to a separate period tracker app.

## How the chatbot works

The home page assistant is a keyword-matching bot written in plain JavaScript (`chatbot/chatbot.js`). It doesn't use a trained model or an AI service.

1. It asks a few set-up questions, such as name and cycle length. The answers stay in the browser tab and are gone on reload.
2. It loads about 1,200 question-and-answer pairs from `femcare_data.csv`.
3. For each message, it returns the answer whose question best matches the words in the message. Rarer words count for more.

Because it only counts shared words, a short or unusual message can get an off-topic answer. `chatbot.html` is a simpler version with a fixed reply for each topic.

The information is for learning and doesn't replace medical advice.

## Built with

Figma for the design, then HTML, CSS and JavaScript. Hosted on Vercel.

## Run it locally

The chatbot loads its answers from a file, so the site needs a local web server. Opening `index.html` directly shows the pages, but the chatbot can't answer.

```bash
git clone https://github.com/RohandJoel/LunaCare.git
cd LunaCare
python3 -m http.server 8000
```

Then open http://localhost:8000.

## My role

The LunaCare site was a group project. My main part was [LunaCare Community](https://github.com/RohandJoel/Luna-Care-Community-), which I built.

Part of my portfolio: https://portfoliorohanjoel.netlify.app
