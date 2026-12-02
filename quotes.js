(function () {
  const QUOTE_COLOR = '#e879f9';

  const style = document.createElement('style');
  style.textContent = `.tm-colored-quote { color: ${QUOTE_COLOR}; }`;
  document.head.appendChild(style);

  const quoteRegex = /("[^"\n]+"|“[^”\n]+”)/g;

  function colorizeNode(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (
          parent.closest('.tm-colored-quote, pre, code, textarea, input, script, style')
        ) {
          return NodeFilter.FILTER_REJECT;
        }
        return quoteRegex.test(node.nodeValue)
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT;
      },
    });

    const nodesToReplace = [];
    let current;
    while ((current = walker.nextNode())) {
      nodesToReplace.push(current);
    }

    nodesToReplace.forEach((textNode) => {
      quoteRegex.lastIndex = 0;
      const frag = document.createDocumentFragment();
      const parts = textNode.nodeValue.split(quoteRegex);

      parts.forEach((part) => {
        if (!part) return;
        if (quoteRegex.test(part)) {
          const span = document.createElement('span');
          span.className = 'tm-colored-quote';
          span.textContent = part;
          frag.appendChild(span);
        } else {
          frag.appendChild(document.createTextNode(part));
        }
        quoteRegex.lastIndex = 0;
      });

      textNode.parentNode.replaceChild(frag, textNode);
    });
  }

  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          colorizeNode(node);
        } else if (node.nodeType === Node.TEXT_NODE && node.parentElement) {
          colorizeNode(node.parentElement);
        }
      }
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });

  colorizeNode(document.body);
})();
