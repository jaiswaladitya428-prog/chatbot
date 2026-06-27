import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

// Load environment variables from .env
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Chat streaming endpoint
app.post('/api/chat', async (req, res) => {
  const { messages, model, systemInstruction, temperature } = req.body;

  // Retrieve API key from request headers or environment variables
  const apiKey = req.headers['x-api-key'] || process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(400).json({
      error: 'Gemini API Key is missing. Please configure it in your server .env file or enter it in the chat settings.'
    });
  }

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'Messages array is required and cannot be empty.' });
  }

  try {
    // Initialize the Google Gen AI client with the key
    const ai = new GoogleGenAI({ apiKey });

    // Format messages for the Gemini API structure:
    // role: 'user' or 'model'
    // parts: [{ text: '...' }]
    const contents = messages.map(msg => {
      // Map standard roles: user -> user, assistant -> model
      const role = msg.role === 'assistant' ? 'model' : 'user';
      return {
        role,
        parts: [{ text: msg.content }]
      };
    });

    // Configure the stream parameters
    const streamConfig = {
      model: model || 'gemini-2.0-flash',
      contents: contents,
      config: {
        temperature: temperature !== undefined ? parseFloat(temperature) : 0.7,
      }
    };

    // Add systemInstruction if present
    if (systemInstruction && systemInstruction.trim() !== '') {
      streamConfig.config.systemInstruction = systemInstruction.trim();
    }

    // Set headers for streaming chunked response
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Transfer-Encoding', 'chunked');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    // Call the streaming Gemini API
    const responseStream = await ai.models.generateContentStream(streamConfig);

    for await (const chunk of responseStream) {
      if (chunk.text) {
        res.write(chunk.text);
      }
    }

    res.end();
  } catch (error) {
    console.error('Error generating content stream:', error);
    
    if (!res.headersSent) {
      res.status(500).json({ error: error.message || 'An error occurred while calling the Gemini API.' });
    } else {
      res.write(`\n\n[API Error: ${error.message || 'An error occurred during response streaming.'}]`);
      res.end();
    }
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
  console.log(`Open http://localhost:${PORT} in your browser to use the chatbot.`);
});
