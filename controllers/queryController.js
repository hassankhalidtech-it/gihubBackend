import Organization from "../models/organizationModel.js";
import Repo from "../models/repoModel.js";
import Commit from "../models/commitModel.js";
import Pull from "../models/pullRequestModel.js";
import Issue from "../models/issueModel.js";
import User from "../models/userModel.js";

// Centralized mapping of collection names to their respective Mongoose models
const models = {
    organizations: Organization,
    repos: Repo,
    commits: Commit,
    pulls: Pull,
    issues: Issue,
    users: User,
};


const getModel = (collectionName) => {
    const model = models[collectionName];
    if (!model) {
        throw new Error(`The collection '${collectionName}' is not recognized or supported.`);
    }
    return model;
};

// Builds a MongoDB query based on column filters and an optional global search term.
// collection: Name of the MongoDB collection being queried.
// filterModel: Column-level filter settings from the UI/table.
// globalSearch: A search keyword applied across multiple fields.
// Returns: A MongoDB query object ready to be used in a find() call.

const buildMongoQuery = (collection, filterModel, globalSearch) => {
    const query = {};

    // Apply column-specific filters
    for (const colId in filterModel) {
        const filter = filterModel[colId];

        // Ensure filter and its value exist before processing
        if (!filter || !filter.filter) continue;

        // Determine the type of filter and apply the corresponding MongoDB operator
        switch (filter.type) {
            case "contains":
                // Case-insensitive substring match
                query[colId] = { $regex: filter.filter, $options: "i" };
                break;
            case "equals":
                // Exact match
                query[colId] = { $eq: filter.filter };
                break;
            case "startsWith":
                // Case-insensitive starts-with match
                query[colId] = { $regex: `^${filter.filter}`, $options: "i" };
                break;
            default:
                // Optionally handle unsupported filter types or log a warning
                console.warn(`Unsupported filter type: ${filter.type} for column: ${colId}`);
                break;
        }
    }

    // Apply global search across predefined searchable fields for the collection
    if (globalSearch) {
        // Define searchable fields for each collection
        const searchableFields = {
            organizations: ["login", "name", "description"],
            repos: ["name", "fullName", "description"],
            commits: ["sha", "message", "author.name", "committer.name"],
            pulls: ["title", "body", "author.login"],
            issues: ["title", "body", "author.login"],
            users: ["login", "name", "email"],
        };

        const fields = searchableFields[collection] || [];
        // Create an array of OR conditions for global search
        const orQuery = fields.map((field) => ({
            [field]: { $regex: globalSearch, $options: "i" }, // Case-insensitive regex search
        }));

        // If there are searchable fields, add them to the query with $or operator
        if (orQuery.length > 0) {
            query.$or = orQuery;
        }
    }

    return query;
};


export const queryCollection = async (req, res) => {
    try {
        const { collection } = req.params;
        // Retrieve the appropriate Mongoose model for the collection
        const model = getModel(collection);

        // Extract query parameters from the request body
        const { startRow, endRow, sortModel, filterModel, globalSearch } = req.body;

        // Build the MongoDB query based on filters and global search
        const query = buildMongoQuery(collection, filterModel, globalSearch);

        // Initialize sorting object
        let sort = {};
        if (sortModel && sortModel.length > 0) {
            // Apply sorting based on sortModel, mapping 'asc' to 1 and 'desc' to -1
            sortModel.forEach(({ colId, sort: sortType }) => {
                sort[colId] = sortType === "asc" ? 1 : -1;
            });
        } else {
            // Default sort by _id 
            sort = { _id: 1 };
        }

        // Calculate pagination parameters
        // Ensure pageSize is at least 1, default to 50 if not specified
        const pageSize = Math.max(1, endRow - startRow || 50);
        // Default skip to 0 if not specified
        const skip = startRow || 0;

        // Execute both find and countDocuments queries concurrently for efficiency
        const [rows, totalCount] = await Promise.all([
            model.find(query).sort(sort).skip(skip).limit(pageSize).lean(), // .lean() for plain JavaScript objects
            model.countDocuments(query),
        ]);

        // Respond with success status and fetched data
        return res.status(200).json({
            status: 200,
            message: 'Data Fetched Successfully.',
            data: {
                rows,
                lastRow: totalCount, // totalCount represents the last row index for pagination
            }
        });
    } catch (error) {
        // Log the detailed error for debugging purposes
        console.error("Query Error:", error.message);
        // Respond with a 500 status code and a human-readable error message
        res.status(500).json({
            error: "Failed to query collection",
            message: error.message, // Provide the specific error message to the client
        });
    }
};
