from duckduckgo_search import DDGS


def search_web(query: str, max_results: int = 5) -> list:
    try:
        with DDGS() as ddgs:
            results = []
            for r in ddgs.text(query, max_results=max_results):
                results.append({
                    "title": r["title"],
                    "url": r["href"],
                    "snippet": r["body"]
                })
            return results
    except Exception as e:
        return [{"title": "搜索出错", "url": "", "snippet": str(e)}]
