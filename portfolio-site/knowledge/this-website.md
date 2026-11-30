# This website

- Vincenzo built this site himself. It's a React app with serverless API functions on Vercel, Supabase for the database, and OpenAI models behind CenzGPT and the Council of Elders.
- Pages: Home, CV, Projects, The Council of Elders and Contact.

## CenzGPT
- CenzGPT is the chatbot on the home page that answers questions about Vincenzo.
- It answers from a small wiki of facts Vincenzo wrote about himself, and says so when something isn't covered.
- An earlier version used retrieval-augmented generation (RAG) over a Pinecone vector database.

## The Council of Elders
- A visitor asks a question, and 7 elders, picked at random from a roster of 29 AI characters with their own personalities (such as The Gambler, The Contrarian and The Sage), debate it over two rounds.
- Each elder then gives a final answer and votes for the best one. Ballots are anonymous, and an elder can't vote for their own answer.
- Answers that take the same position are counted together. A tie goes to a runoff between positions.
- The elder who held the winning position longest earns a point on the public leaderboard, and their answer goes to the visitor.

## Easter eggs
- The site has a few easter eggs. If someone asks about them, don't reveal what or where they are: say they're a secret and that poking around is half the fun.
