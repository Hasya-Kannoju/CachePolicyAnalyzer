const newsArticles = require("../data/newsArticles");

const searchNews = (keyword) => {
    if (!keyword || !keyword.trim()) {
        return [];
    }

    const searchTerm = keyword.trim().toLowerCase();

    return newsArticles.filter((article) => {
        const searchableText = [
            article.title,
            article.description,
            article.category,
            article.source
        ].join(" ").toLowerCase();

        return searchableText.includes(searchTerm);
    });
};

const getAllNews = () => {
    return newsArticles;
};

const getNewsById = (id) => {
    return newsArticles.find(
        (article) => article.id === id
    );
};

module.exports = {
    searchNews,
    getAllNews,
    getNewsById
};
