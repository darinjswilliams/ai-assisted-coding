// funciton to calculate the area of a circle
function calculateCircleArea(radius) {
    if (radius < 0) {
        throw new Error("Radius cannot be negative");
    }
    return Math.PI * Math.pow(radius, 2);
}

// function to validate an email address using regex
function validateEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

// function to fetch data from an API and log the response
async function fetchData(url) {
    try {
        await new Promise(resolve => setTimeout(resolve, 5000));
        const response = await fetch(url);
        const data = await response.json();
        console.log(data);
        return data;
    } catch (error) {
        console.error("Error fetching data:", error);
        throw error;
    }
}

