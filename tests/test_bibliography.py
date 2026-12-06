import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from scripts import build


class BibliographyTests(unittest.TestCase):
    def test_editions_survive_additions_and_credit_corrections(self):
        problem = {'id': 'P-100', 'title': 'Test problem', 'slug': 'test-problem'}
        attempt = {'id': 'A-100', 'title': 'First attempt', 'slug': 'first-attempt',
                   'credit': 'Two & Three', 'excluded': 'One route',
                   'sources': [('Original paper', 'https://example.org/paper')]}
        with tempfile.TemporaryDirectory() as tmp, patch.object(build, 'SITE', Path(tmp)):
            def freeze(attempts):
                edition = build.freeze_bibliography(problem, attempts)
                return Path(tmp, 'bibliographies', f'P-100-{edition}.html')

            empty = freeze([])
            original = freeze([attempt])
            prior = original.read_bytes()
            self.assertEqual(original, freeze([attempt]))
            corrected = freeze([{**attempt, 'credit': 'Corrected name'}])
            self.assertNotEqual(original, corrected)
            self.assertIn('No attempts were archived', empty.read_text())
            self.assertIn('Two &amp; Three', original.read_text())
            self.assertIn('https://example.org/paper', original.read_text())
            self.assertIn('Corrected name', corrected.read_text())
            self.assertEqual(prior, original.read_bytes())
