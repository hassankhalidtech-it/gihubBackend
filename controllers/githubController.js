import axios from "axios";
import GithubIntegration from "../models/integerationModel.js";
import Organization from "../models/organizationModel.js";
import Repo from "../models/repoModel.js";
import Commit from "../models/commitModel.js";
import Pull from "../models/pullRequestModel.js";
import Issue from "../models/issueModel.js";
import User from "../models/userModel.js";
import { fetchAllPages } from "../helpers/githubAPI.js";
import pLimit from 'p-limit';

// Exchange GitHub OAuth code for token
export const exchangeCode = async (req, res) => {
    const { code } = req.body;
    
    // Validate authorization code
    if (!code) {
        return res.status(400).json({ 
            message: "Authorization code is required to connect GitHub. Please provide a valid code.",
            status: 400,
            data: null
        });
    }

    try {
        // Step 1: Exchange the authorization code for an access token with GitHub
        const tokenResponse = await axios.post(
            "https://github.com/login/oauth/access_token",
            {
                client_id: process.env.GITHUB_CLIENT_ID,
                client_secret: process.env.GITHUB_CLIENT_SECRET,
                code,
            },
            { 
                headers: { 
                    Accept: "application/json" 
                } 
            }
        );

        const access_token = tokenResponse.data.access_token;
        
        // If no access token is received, it indicates an issue with the exchange
        if (!access_token) {
            return res.status(400).json({ 
                message: "Failed to obtain an access token from GitHub. Please ensure the code is valid and try again.",
                status: 400,
                data: null
            });
        }

        // Step 2: Use the obtained access token to fetch the authenticated user's profile from GitHub
        const userResponse = await axios.get("https://api.github.com/user", {
            headers: { 
                Authorization: `Bearer ${access_token}` 
            },
        });

        const user = userResponse.data;

        // Step 3: Store or update the GitHub integration details in our database
        let integration = await GithubIntegration.findOne({ githubId: user.id });

        if (integration) {
            // If an integration already exists for this GitHub user, update their access token and connection timestamp
            integration.accessToken = access_token;
            integration.connectedAt = new Date();
            await integration.save();
        } else {
            // If this is a new integration, create a new record in the database
            integration = await GithubIntegration.create({
                githubId: user.id,
                username: user.name || user.login, // Use user's name if available, otherwise fallback to login
                accessToken: access_token,
                connectedAt: new Date(),
            });
        }

        // Respond with a success message and relevant user data
        res.json({
            status: 200,
            message: "GitHub account connected successfully!",
            data: {
                name: user.name || user.login,
                connected_at: integration.connectedAt,
            }
        });

    } catch (error) {
        // Log the detailed error for debugging purposes
        console.error("GitHub OAuth Exchange Error:", error.response?.data || error.message);
        
        // Provide a user-friendly error message
        res.status(500).json({ 
            message: "Failed to connect GitHub account. Please verify your credentials and try again.",
            status: 500,
            data: null
        });
    }
};

// Check integration status
export const getIntegrationStatus = async (req, res) => {
    try {
        // Attempt to find an existing GitHub integration record in the database
        const integration = await GithubIntegration.findOne();
        
        // If no integration record is found, inform the user
        if (!integration) {
            return res.status(404).json({
                status: 404,
                message: "No GitHub integration found. Please connect your GitHub account first.",
                data: null,
            });
        }

        const token = integration.accessToken;
        const githubApiUrl = "https://api.github.com/user";

        try {
            // Validate the stored access token by making a request to the GitHub API
            const response = await axios.get(githubApiUrl, {
                headers: {
                    Authorization: `token ${token}`,
                    Accept: "application/vnd.github+json",
                },
            });

            // If the token is valid, return the active integration status
            return res.json({
                status: 200,
                message: "GitHub integration is active and functioning correctly.",
                data: {
                    name: response.data.login || integration.username, 
                    connected_at: integration.connectedAt,
                },
            });

        } catch (err) {
            // Handle specific GitHub API errors, such as an invalid or expired token
            if (err.response && err.response.status === 401) {
                return res.json({
                    status: 401,
                    message: "GitHub access token is invalid or expired. Please reconnect your GitHub account to restore functionality.",
                    data: null,
                });
            }

            // Log any other unexpected GitHub API errors for debugging
            console.error("GitHub API validation error:", err.message);
            
            // Provide a generic error message for other API issues
            return res.json({
                status: 500,
                message: "Unable to validate GitHub token at this time due to an unexpected API error. Please try again later.",
                data: null,
            });
        }

    } catch (error) {
        // Handle errors that occur during database interaction or other unexpected issues
        console.error("Integration status check error:", error);
        
        // Provide a user-friendly error message
        return res.json({
            status: 500,
            message: "Failed to check GitHub integration status. An internal server error occurred. Please try again later.",
            data: null,
        });
    }
};

// Remove integration
export const removeIntegration = async (req, res) => {
    try {
        // Delete all associated GitHub data from the database to ensure a clean removal
        await Promise.all([
            GithubIntegration.deleteMany({}),
            Organization.deleteMany({}),
            Repo.deleteMany({}),
            Commit.deleteMany({}),
            Pull.deleteMany({}),
            Issue.deleteMany({}),
            User.deleteMany({}),
        ]);

        // Respond with a success message
        res.json({
            status: 200,
            message: "GitHub integration and all associated data have been successfully removed."
        });
    } catch (error) {
        // Log the error for debugging
        console.error("Error removing GitHub integration:", error);
        
        // Provide a user-friendly error message
        res.status(500).json({ 
            status: 500,
            message: "Failed to remove GitHub integration. Please try again.",
            data: null
        });
    }
};

// Synchronize GitHub data (organizations, repositories, commits, pull requests, issues, users) with the database
export const syncGithub = async (req, res) => {
    try {
        // Retrieve the GitHub integration details from the database
        const integration = await GithubIntegration.findOne();
        if (!integration) {
            return res.status(404).json({
                status: 404,
                message: "No GitHub integration found. Please connect your GitHub account before attempting to sync.",
                data: null,
            });
        }

        const token = integration.accessToken;
        const lastSyncDate = integration.lastSyncDate;

        const ORG_CONCURRENCY_LIMIT = 5; // Limit concurrent organization processing
        const REPO_CONCURRENCY_LIMIT = 10; // Limit concurrent repository processing
        const limitOrgs = pLimit(ORG_CONCURRENCY_LIMIT);
        const limitRepos = pLimit(REPO_CONCURRENCY_LIMIT);

        // 1. Fetch organizations associated with the authenticated user
        const orgs = await fetchAllPages("https://api.github.com/user/orgs", token);

        // Prepare bulk write operations for organizations
        const organizationBulkOperations = orgs.map(org => ({
            updateOne: {
                filter: { githubId: org.id },
                update: {
                    $set: {
                        login: org.login,
                        name: org.name,
                        url: org.html_url,
                        description: org.description,
                    },
                },
                upsert: true,
            },
        }));
        if (organizationBulkOperations.length > 0) {
            await Organization.bulkWrite(organizationBulkOperations);
        }

        // Fetch all organizations from DB to create a map for quick lookups
        const dbOrganizations = await Organization.find({ githubId: { $in: orgs.map(o => o.id) } });
        const orgGithubIdToDbIdMap = new Map(dbOrganizations.map(org => [org.githubId, org._id]));

        let allRepoBulkOperations = [];
        let allUserBulkOperations = [];
        let allCommitBulkOperations = [];
        let allPullRequestBulkOperations = [];
        let allIssueBulkOperations = [];

        const organizationDataPromises = orgs.map(org => limitOrgs(async () => {
            const organizationLogin = org.login;
            const databaseOrganizationId = orgGithubIdToDbIdMap.get(org.id);

            if (!databaseOrganizationId) {
                console.warn(`Organization with githubId ${org.id} not found in DB after bulkWrite. Skipping.`);
                return { organization: organizationLogin, error: "Organization not found in DB." };
            }

            // Fetch repositories for the current organization
            const repos = await fetchAllPages(`https://api.github.com/orgs/${organizationLogin}/repos`, token);

            // Accumulate repository bulk write operations
            repos.forEach(repo => {
                allRepoBulkOperations.push({
                    updateOne: {
                        filter: { githubId: repo.id },
                        update: {
                            $set: {
                                name: repo.name,
                                fullName: repo.full_name,
                                description: repo.description,
                                htmlUrl: repo.html_url,
                                private: repo.private,
                                defaultBranch: repo.default_branch,
                                organization: databaseOrganizationId,
                            },
                        },
                        upsert: true,
                    },
                });
            });

            return { organization: organizationLogin, repos: repos.map(r => ({ githubId: r.id, name: r.name })) };
        }));

        const organizationsWithRepos = await Promise.all(organizationDataPromises);

        // Execute bulk write for all repositories
        if (allRepoBulkOperations.length > 0) {
            await Repo.bulkWrite(allRepoBulkOperations);
        }

        // Fetch all repositories from DB to create a map for quick lookups
        const allGithubRepoIds = organizationsWithRepos.flatMap(orgData => orgData.repos.map(r => r.githubId));
        const dbRepositories = await Repo.find({ githubId: { $in: allGithubRepoIds } });
        const repoGithubIdToDbIdMap = new Map(dbRepositories.map(repo => [repo.githubId, repo._id]));

        const repositoryDataPromises = organizationsWithRepos.flatMap(orgData => {
            const organizationLogin = orgData.organization;
            return orgData.repos.map(repoInfo => limitRepos(async () => {
                const repositoryName = repoInfo.name;
                const repositoryGithubId = repoInfo.githubId;
                const repositoryBaseUrl = `https://api.github.com/repos/${organizationLogin}/${repositoryName}`;
                const databaseRepositoryId = repoGithubIdToDbIdMap.get(repositoryGithubId);

                if (!databaseRepositoryId) {
                    console.warn(`Repository with githubId ${repositoryGithubId} not found in DB after bulkWrite. Skipping.`);
                    return { repo: repositoryName, error: "Repository not found in DB." };
                }

                const MAX_ITEMS_PER_FETCH = 3000;
                const sinceParam = lastSyncDate ? `?since=${lastSyncDate.toISOString()}` : '';

                try {
                    // Fetch default branch and check for issues concurrently
                    const [repoDetailsResult, commitsResult, pullsResult, issuesResult] = await Promise.allSettled([
                        axios.get(`${repositoryBaseUrl}`, { headers: { Authorization: `token ${token}` } }),
                        fetchAllPages(`${repositoryBaseUrl}/commits?sha=${repoInfo.defaultBranch}${sinceParam}`, token, MAX_ITEMS_PER_FETCH),
                        fetchAllPages(`${repositoryBaseUrl}/pulls?state=all${sinceParam}`, token, MAX_ITEMS_PER_FETCH),
                        fetchAllPages(`${repositoryBaseUrl}/issues?state=all${sinceParam}`, token, MAX_ITEMS_PER_FETCH),
                    ]);

                    const defaultBranch = repoDetailsResult.status === 'fulfilled' ? repoDetailsResult.value.data.default_branch : null;
                    const hasIssues = repoDetailsResult.status === 'fulfilled' ? repoDetailsResult.value.data.has_issues : false;

                    const commitsUrl = defaultBranch ? `${repositoryBaseUrl}/commits?sha=${defaultBranch}${sinceParam}` : null;

                    const [commits, pulls, issues] = await Promise.allSettled([
                        commitsUrl ? fetchAllPages(commitsUrl, token, MAX_ITEMS_PER_FETCH) : Promise.resolve([]),
                        pullsResult.status === 'fulfilled' ? Promise.resolve(pullsResult.value) : Promise.resolve([]),
                        hasIssues ? (issuesResult.status === 'fulfilled' ? Promise.resolve(issuesResult.value) : Promise.resolve([])) : Promise.resolve([]),
                    ]);

                    const successfulCommits = commits.status === 'fulfilled' ? commits.value : [];
                    const successfulPulls = pulls.status === 'fulfilled' ? pulls.value : [];
                    const successfulIssues = issues.status === 'fulfilled' ? issues.value : [];

                    // Collect unique users
                    const uniqueUsers = new Map();
                    const addUniqueUser = (user) => {
                        if (user && user.id) {
                            uniqueUsers.set(user.id, {
                                githubId: user.id,
                                login: user.login,
                                avatarUrl: user.avatar_url,
                                url: user.html_url,
                            });
                        }
                    };

                    successfulCommits.forEach(c => {
                        addUniqueUser(c.author);
                        addUniqueUser(c.committer);
                    });
                    successfulPulls.forEach(p => addUniqueUser(p.user));
                    successfulIssues.forEach(i => {
                        addUniqueUser(i.user);
                        i.assignees.forEach(a => addUniqueUser(a));
                    });

                    Array.from(uniqueUsers.values()).forEach(user => {
                        allUserBulkOperations.push({
                            updateOne: {
                                filter: { githubId: user.githubId },
                                update: { $set: user },
                                upsert: true,
                            },
                        });
                    });

                    // Accumulate bulk write operations for commits
                    successfulCommits.forEach(c => {
                        allCommitBulkOperations.push({
                            updateOne: {
                                filter: { sha: c.sha },
                                update: {
                                    $set: {
                                        message: c.commit.message,
                                        author: {
                                            name: c.commit.author.name,
                                            email: c.commit.author.email,
                                            date: c.commit.author.date,
                                            githubId: c.author ? c.author.id : null,
                                        },
                                        committer: {
                                            name: c.commit.committer.name,
                                            email: c.commit.committer.email,
                                            date: c.commit.committer.date,
                                            githubId: c.committer ? c.committer.id : null,
                                        },
                                        url: c.html_url,
                                        repo: databaseRepositoryId,
                                    },
                                },
                                upsert: true,
                            },
                        });
                    });

                    // Accumulate bulk write operations for pull requests
                    successfulPulls.forEach(p => {
                        allPullRequestBulkOperations.push({
                            updateOne: {
                                filter: { githubId: p.id },
                                update: {
                                    $set: {
                                        title: p.title,
                                        body: p.body,
                                        state: p.state,
                                        merged: p.merged_at !== null,
                                        author: {
                                            login: p.user.login,
                                            githubId: p.user.id,
                                        },
                                        createdAt: p.created_at,
                                        updatedAt: p.updated_at,
                                        closedAt: p.closed_at,
                                        mergedAt: p.merged_at,
                                        url: p.html_url,
                                        repo: databaseRepositoryId,
                                    },
                                },
                                upsert: true,
                            },
                        });
                    });

                    // Accumulate bulk write operations for issues
                    successfulIssues.forEach(i => {
                        allIssueBulkOperations.push({
                            updateOne: {
                                filter: { githubId: i.id },
                                update: {
                                    $set: {
                                        title: i.title,
                                        body: i.body,
                                        state: i.state,
                                        author: {
                                            login: i.user.login,
                                            githubId: i.user.id,
                                        },
                                        assignees: i.assignees.map(a => ({
                                            login: a.login,
                                            githubId: a.id,
                                        })),
                                        createdAt: i.created_at,
                                        updatedAt: i.updated_at,
                                        closedAt: i.closed_at,
                                        url: i.html_url,
                                        repo: databaseRepositoryId,
                                    },
                                },
                                upsert: true,
                            },
                        });
                    });

                    return {
                        repo: repositoryName,
                        commitsCount: successfulCommits.length,
                        pullsCount: successfulPulls.length,
                        issuesCount: successfulIssues.length,
                    };
                } catch (repositoryError) {
                    console.error(`Error fetching data for repository ${repositoryName} in organization ${organizationLogin}:`, repositoryError.message);
                    return {
                        repo: repositoryName,
                        error: repositoryError.message,
                    };
                }
            }));
        });

        const repositoryDataResults = await Promise.all(repositoryDataPromises.flat());

        // Execute all accumulated bulk write operations
        if (allUserBulkOperations.length > 0) {
            await User.bulkWrite(allUserBulkOperations);
        }
        if (allCommitBulkOperations.length > 0) {
            await Commit.bulkWrite(allCommitBulkOperations);
        }
        if (allPullRequestBulkOperations.length > 0) {
            await Pull.bulkWrite(allPullRequestBulkOperations);
        }
        if (allIssueBulkOperations.length > 0) {
            await Issue.bulkWrite(allIssueBulkOperations);
        }

        // Update lastSyncDate
        integration.lastSyncDate = new Date();
        await integration.save();

        // Map repositoryDataResults back to organizations
        let repoResultIndex = 0;
        const finalOrganizationData = organizationsWithRepos.map(orgData => {
            const reposForOrg = orgData.repos.map(() => repositoryDataResults[repoResultIndex++]);
            return {
                organization: orgData.organization,
                repos: reposForOrg,
            };
        });

        // 4. Respond with a success message and the synchronized data summary
        return res.json({
            status: 200,
            message: "GitHub data successfully synchronized with the database.",
            data: finalOrganizationData,
        });
    } catch (err) {
        console.error("Error during GitHub synchronization process:", err.message);
        return res.status(500).json({
            status: 500,
            message: "An internal server error occurred during GitHub synchronization. Please try again later.",
            error: err.message,
        });
    }
};
