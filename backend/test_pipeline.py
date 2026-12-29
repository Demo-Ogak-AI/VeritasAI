import unittest
from unittest.mock import patch

import pipeline


class RunPipelineTests(unittest.TestCase):
    def test_publishes_new_sources_in_categories_with_existing_articles(self):
        articles = [
            {
                "id": 1,
                "category": "science",
                "provenance_metadata": {
                    "sources": [{"url": "https://wire.test/already-reported"}]
                },
            }
        ]
        sources = [
            {"url": "https://wire.test/already-reported", "category": "science"},
            {"url": "https://wire.test/new-science", "category": "science"},
            {"url": "https://wire.test/new-finance", "category": "finance"},
        ]
        processed = []

        def record_category(_client, category, category_sources, *_args):
            processed.append((category, [source["url"] for source in category_sources]))

        with (
            patch.object(pipeline, "_get_llm_client", return_value=object()),
            patch.object(pipeline, "_process_category", side_effect=record_category),
        ):
            pipeline.run_pipeline(sources, articles)

        self.assertCountEqual(
            processed,
            [
                ("science", ["https://wire.test/new-science"]),
                ("finance", ["https://wire.test/new-finance"]),
            ],
        )


if __name__ == "__main__":
    unittest.main()
