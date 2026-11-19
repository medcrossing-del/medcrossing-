"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { featuredArticle, publishedArticles } from "../../data/articles";

const formatDate = (date) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00`));

function ArticleMeta({ article }) {
  return (
    <div className="home-article-meta">
      <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
      <span aria-hidden="true">•</span>
      <span>By {article.author}</span>
      <span aria-hidden="true">•</span>
      <span>{article.readTime}</span>
    </div>
  );
}

function ArticleCard({ article }) {
  return (
    <Link href={`/articles/${article.slug}`} className="home-article-card">
      <div className="home-article-card-image">
        <Image
          src={article.image}
          alt=""
          fill
          sizes="(max-width: 767px) 86vw, (max-width: 1199px) 43vw, 31vw"
        />
      </div>
      <div className="home-article-card-content">
        <span className="home-article-category">{article.category}</span>
        <h3>{article.title}</h3>
        <p>{article.excerpt}</p>
        <ArticleMeta article={article} />
      </div>
    </Link>
  );
}

export default function HomeArticles() {
  const carouselRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const carouselArticles = publishedArticles.filter(
    (article) => article.slug !== featuredArticle?.slug,
  );

  useEffect(() => {
    const carousel = carouselRef.current;
    if (!carousel) return undefined;

    const updateScrollState = () => {
      setCanScrollLeft(carousel.scrollLeft > 4);
      setCanScrollRight(
        carousel.scrollLeft + carousel.clientWidth < carousel.scrollWidth - 4,
      );
    };

    updateScrollState();
    carousel.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);
    return () => {
      carousel.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [carouselArticles.length]);

  const scrollCarousel = (direction) => {
    carouselRef.current?.scrollBy({
      left: direction * (carouselRef.current.clientWidth * 0.86),
      behavior: "smooth",
    });
  };

  if (!featuredArticle) return null;

  return (
    <section className="home-articles-section" aria-labelledby="health-wellness-heading">
      <div className="home-articles-container">
        <div className="home-articles-heading-row">
          <div>
            <span className="home-articles-eyebrow">From MedCrossing</span>
            <h2 id="health-wellness-heading">Health &amp; Wellness</h2>
            <p>Explore helpful insights and practical guidance for a healthier life.</p>
          </div>
          <Link href="/articles" className="home-articles-view-all">
            View All Articles <span aria-hidden="true">→</span>
          </Link>
        </div>

        <Link
          href={`/articles/${featuredArticle.slug}`}
          className="home-featured-article"
        >
          <div className="home-featured-image">
            <Image
              src={featuredArticle.image}
              alt=""
              fill
              priority
              sizes="(max-width: 767px) 100vw, 52vw"
            />
          </div>
          <div className="home-featured-content">
            <span className="home-articles-category">{featuredArticle.category}</span>
            <h3>{featuredArticle.title}</h3>
            <p>{featuredArticle.excerpt}</p>
            <ArticleMeta article={featuredArticle} />
            <span className="home-featured-cta">
              Read Article <span aria-hidden="true">→</span>
            </span>
          </div>
        </Link>

        {carouselArticles.length > 0 && (
          <div className="home-article-carousel-area">
            <div className="home-carousel-controls">
              <h3>More to explore</h3>
              <div>
                <button
                  type="button"
                  onClick={() => scrollCarousel(-1)}
                  disabled={!canScrollLeft}
                  aria-label="Show previous articles"
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={() => scrollCarousel(1)}
                  disabled={!canScrollRight}
                  aria-label="Show next articles"
                >
                  →
                </button>
              </div>
            </div>
            <div className="home-article-carousel" ref={carouselRef}>
              {carouselArticles.map((article) => (
                <ArticleCard article={article} key={article.slug} />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
