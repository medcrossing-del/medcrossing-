import Link from "next/link";
import Image from "next/image";
import { publishedArticles } from "../../data/articles";

const formatDate = (date) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00`));

export const metadata = {
  title: "Health & Wellness | MedCrossing",
  description: "Helpful healthcare insights and practical guidance from MedCrossing.",
};

export default function ArticlesPage() {
  return (
    <main className="articles-list-page">
      <div className="articles-list-container">
        <span className="home-articles-eyebrow">From MedCrossing</span>
        <h1>Health &amp; Wellness</h1>
        <p className="articles-list-intro">
          Explore helpful insights and practical guidance for a healthier life.
        </p>
        <div className="articles-list-grid">
          {publishedArticles.map((article) => (
            <Link href={`/articles/${article.slug}`} className="home-article-card" key={article.slug}>
              <div className="home-article-card-image">
                <Image src={article.image} alt="" fill sizes="(max-width: 767px) 100vw, 33vw" />
              </div>
              <div className="home-article-card-content">
                <span className="home-article-category">{article.category}</span>
                <h2>{article.title}</h2>
                <p>{article.excerpt}</p>
                <div className="home-article-meta">
                  <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
                  <span aria-hidden="true">•</span>
                  <span>By {article.author}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
