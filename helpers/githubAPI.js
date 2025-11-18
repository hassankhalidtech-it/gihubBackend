import axios from "axios";

export async function fetchAllPages(url, token, maxItems) {
  const results = []; 
  let page = 1; 
  const perPage = 100; 

  // Loop indefinitely until all pages are fetched or maxItems limit is reached
  while (true) {
    try {
      // Construct the URL with pagination parameters
      const requestUrl = `${url}${url.includes('?') ? '&' : '?'}per_page=${perPage}&page=${page}`;
      
      // Make the GET request to the GitHub API
      const res = await axios.get(requestUrl, {
        headers: {
          Authorization: `token ${token}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
        },
      });

      // If no data is returned or the data array is empty, it means there are no more pages
      if (!res.data || res.data.length === 0) {
        break; // Exit the loop
      }

      // Add fetched data to the results array
      results.push(...res.data);

      // Check if the maximum number of items has been reached
      if (results.length >= maxItems) {
        // Return a slice of the results up to maxItems
        return results.slice(0, maxItems);
      }

      // If the number of items returned is less than perPage, it means this is the last page
      if (res.data.length < perPage) {
        break;
      }

      page++; // Increment page number for the next request
      // Introduce a small delay to respect GitHub's rate limits and avoid overwhelming the API
      await new Promise((r) => setTimeout(r, 100));
    } catch (err) {
      console.error(`Error fetching data from ${url} on page ${page}:`, err.message);
      // Break the loop on error to prevent infinite retries 
      break;
    }
  }

  return results; // Return all accumulated results
}
