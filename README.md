AI Whiteboard

A collaborative-style whiteboard application built with React, Vite, and Tailwind CSS. This application features real-time drawing tools and integrates Generative AI (Stable Diffusion via Hugging Face) to create images directly on the canvas.

Features

Freehand Drawing: Customizable pencil tool with adjustable colors and stroke sizes.

AI Image Generation: Generate images from text prompts using Stable Diffusion XL (via Hugging Face Inference API).

Infinite Canvas Feel: Responsive whiteboard that adjusts to your window size.

Local Proxy Setup: Configured to bypass CORS issues during local development.

Screenshots

Tip: The AI Whiteboard in action.

Prerequisites

Node.js (v14 or higher)

A free Hugging Face Account (for the API token).

Installation

Clone the repository:

git clone [https://github.com/mumma-quincy/ai-whiteboard.git](https://github.com/mumma-quincy/ai-whiteboard.git)
cd ai-whiteboard


Install dependencies:

npm install


Environment Setup (Crucial):
Create a file named .env in the root directory (do not commit this file). Add your Hugging Face API key:

VITE_HF_API_KEY=hf_your_token_here


Configuration

This project uses a local proxy in vite.config.js to communicate with Hugging Face's servers without hitting CORS errors.

If you encounter 404 or 410 errors, ensure your vite.config.js is set up to route requests to https://router.huggingface.co.

Running the App

Start the local development server:

npm run dev


Open your browser to the URL shown in the terminal (usually http://localhost:5173).

Troubleshooting

"Missing API Key": Ensure you have a .env file and that the variable name starts with VITE_.

"Proxy error": Stop the terminal (Ctrl+C) and run npm run dev again. This is required whenever you change vite.config.js.

License

MIT