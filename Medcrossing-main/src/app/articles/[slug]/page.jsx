import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getArticleBySlug, publishedArticles } from "../../../data/articles";

const formatDate = (date) =>
  new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00`));

export function generateStaticParams() {
  return publishedArticles.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }) {
  const article = getArticleBySlug((await params).slug);
  return article
    ? { title: `${article.title} | MedCrossing`, description: article.excerpt }
    : {};
}

export default async function ArticlePage({ params }) {
  const article = getArticleBySlug((await params).slug);
  if (!article) notFound();

  return (
    <main className="article-detail-page">
      <article className="article-detail">
        <Link href="/articles" className="article-back-link">← All Articles</Link>
        <span className="home-articles-category">{article.category}</span>
        <h1>{article.title}</h1>
        <div className="article-detail-meta">
          <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
          <span aria-hidden="true">•</span>
          <span>By {article.author}</span>
          <span aria-hidden="true">•</span>
          <span>{article.readTime}</span>
        </div>
        <div className="article-detail-image">
          <Image
            src={article.image}
            alt={article.title}
            fill
            priority
            sizes="(max-width: 900px) 100vw, 900px"
          />
        </div>
        <p className="article-detail-lede">{article.excerpt}</p>
        {(article.content || []).map((paragraph) =>
          paragraph.startsWith("### ") ? (
            <h3 key={paragraph}>{paragraph.slice(4)}</h3>
          ) : paragraph.startsWith("## ") ? (
            <h2 key={paragraph}>{paragraph.slice(3)}</h2>
          ) : (
            <p key={paragraph}>{paragraph}</p>
          )
        )}
      </article>
    </main>
  );
}
