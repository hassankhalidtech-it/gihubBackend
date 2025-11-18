# SRED.IO GitHub Integration Backend

This repository contains the backend for the SRED.IO GitHub Integration Project. It is built with Node.js, Express, and MongoDB, and is responsible for handling GitHub OAuth, synchronizing GitHub data, and providing a query API for the stored data.

## Features

-   **GitHub OAuth Integration**: Securely connect and authenticate with GitHub accounts.
-   **Data Synchronization**: Synchronize organizations, repositories, commits, pull requests, issues, and users from GitHub to a MongoDB database.
-   **Integration Management**: Check integration status and remove existing integrations.
-   **Query API**: Provides endpoints to query the synchronized GitHub data stored in MongoDB.

## Technologies Used

-   **Node.js**: JavaScript runtime environment.
-   **Express.js**: Web application framework for Node.js.
-   **MongoDB**: NoSQL database for storing GitHub data.
-   **Mongoose**: MongoDB object data modeling (ODM) for Node.js.
-   **Axios**: Promise-based HTTP client for making API requests to GitHub.
-   **Dotenv**: Loads environment variables from a `.env` file.
-   **CORS**: Middleware for enabling Cross-Origin Resource Sharing.
-   **p-limit**: Concurrency limiter for managing parallel requests to the GitHub API during synchronization.

## Setup and Installation

### Prerequisites

-   Node.js (v14 or higher recommended)
-   MongoDB (local or cloud instance)
-   GitHub OAuth Application:
    -   Register a new OAuth application on GitHub.
    -   Set the `Homepage URL` to your frontend application's URL (e.g., `http://localhost:4200`).
    -   Set the `Authorization callback URL` to your backend's GitHub exchange endpoint (e.g., `http://localhost:3000/github/exchange`).

### Environment Variables

Create a `.env` file in the root of the project and add the following variables:

```
PORT=3000
MONGO_URI=mongodb://localhost:27017/sredio_github_integration
GITHUB_CLIENT_ID=YOUR_GITHUB_CLIENT_ID
GITHUB_CLIENT_SECRET=YOUR_GITHUB_CLIENT_SECRET
```

-   `PORT`: The port on which the Express server will run.
-   `MONGO_URI`: Your MongoDB connection string.
-   `GITHUB_CLIENT_ID`: The Client ID from your GitHub OAuth application.
-   `GITHUB_CLIENT_SECRET`: The Client Secret from your GitHub OAuth application.

### Installation

1.  Clone the repository:
    ```bash
    git clone <repository-url>
    cd backend
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```

### Running the Application

1.  Start the MongoDB server.
2.  Start the backend server:
    ```bash
    npm start
    ```
    Or, for development with hot-reloading:
    ```bash
    npm run server
    ```

The server will run on `http://localhost:3000` (or your specified `PORT`).

## API Endpoints

### GitHub Integration Routes (`/github`)

-   **`POST /github/exchange`**: Exchanges a GitHub OAuth authorization code for an access token and stores the integration details.
    -   **Request Body**: `{ "code": "YOUR_AUTHORIZATION_CODE" }`
    -   **Response**: `{ "status": 200, "message": "GitHub account connected successfully!", "data": { "name": "...", "connected_at": "..." } }`
-   **`GET /github/status`**: Checks the status of the GitHub integration and validates the access token.
    -   **Response**: `{ "status": 200, "message": "GitHub integration is active...", "data": { "name": "...", "connected_at": "..." } }`
-   **`GET /github/sync`**: Synchronizes GitHub organizations, repositories, commits, pull requests, issues, and users with the database.
    -   **Response**: `{ "status": 200, "message": "GitHub data successfully synchronized...", "data": [...] }`
-   **`POST /github/remove`**: Removes the GitHub integration and all associated data from the database.
    -   **Response**: `{ "status": 200, "message": "GitHub integration and all associated data have been successfully removed." }`

### Query Routes (`/query`)

-   **`POST /query/:collection`**: Queries a specific MongoDB collection (e.g., `organizations`, `repos`, `commits`, `pulls`, `issues`, `users`).
    -   **URL Parameters**: `:collection` (e.g., `organizations`, `repos`)
    -   **Request Body**: A JSON object representing the MongoDB query criteria (e.g., `{ "name": "my-repo" }`).
    -   **Response**: An array of documents matching the query from the specified collection.

## Database Models

The application uses Mongoose to define the following schemas for storing GitHub data:

-   `GithubIntegration`: Stores the user's GitHub ID, username, access token, and sync dates.
-   `Organization`: Stores GitHub organization details.
-   `Repo`: Stores GitHub repository details, linked to an `Organization`.
-   `Commit`: Stores commit details, linked to a `Repo`.
-   `Pull`: Stores pull request details, linked to a `Repo`.
-   `Issue`: Stores issue details, linked to a `Repo`.
-   `User`: Stores GitHub user details.

## Error Handling

The API provides consistent JSON error responses with `status`, `message`, and `data` fields for easy debugging and client-side handling.

## Contributing

Feel free to fork the repository, open issues, and submit pull requests.
