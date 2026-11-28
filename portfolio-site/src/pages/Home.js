import React, { useState } from 'react';
import '../styles/Home.css';

function Home() {
  const [userInput, setUserInput] = useState('');
  const [llmResponse, setLlmResponse] = useState('');
  const [loading, setLoading] = useState(false);

  const handleInputChange = (event) => {
    setUserInput(event.target.value);
  };

  // Auto-expand function
  const autoExpand = (event) => {
    const textarea = event.target;
    textarea.style.height = "50px"; // Reset height to calculate new height
    textarea.style.height = `${textarea.scrollHeight}px`; // Set height to scroll height
  };

const handleSubmit = async (event) => {
  event.preventDefault();
  setLoading(true);

  const maxRetries = 2;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch('/api', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userInput }),
      });
      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        setLlmResponse(data.result);
        break; // Success, exit loop
      }

      // 400 means the question itself was rejected (empty / too long): don't retry
      if (response.status === 400) {
        setLlmResponse(data.result || 'Please type a question.');
        break;
      }

      throw new Error(`Request failed with status ${response.status}`);
    } catch (error) {
      console.error(`Attempt ${attempt} failed:`, error);

      // If last attempt, show error
      if (attempt === maxRetries) {
        setLlmResponse('Sorry, something went wrong. Please try again.');
      } else {
        // Wait 1 second before retrying
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
  }

  setLoading(false);
};

  return (
    <div className="home">
      <h1>Welcome to my corner of the internet!</h1>
      <p>
      Hi there! I'm Vincenzo Scotto Di Uccio, a full stack data scientist passionate about building innovative applications. 
      Feel free to explore my work and projects, or chat with CenzGPT to learn more about me!
      </p> 

      <form onSubmit={handleSubmit}>
        <textarea
          value={userInput}
          onChange={(e) => { handleInputChange(e); autoExpand(e); }} // Call autoExpand on change
          placeholder="Please ask me a question!"
          rows="1" // Initial row count
          maxLength={1000} // the API rejects anything longer
        />
        <br />
        <button type="submit" disabled={loading}>
          {loading ? 'Thinking...' : 'Ask'}
        </button>
      </form>

      <div>
        {llmResponse && (
          <div>
            <h3>Response:</h3>
            <p>{llmResponse}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default Home;
