import React from 'react';
import ReactMarkdown, { Components } from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneLight, oneDark } from 'react-syntax-highlighter/dist/cjs/styles/prism';

interface MarkdownRendererProps {
  content: string;
  className?: string;
  allowHtml?: boolean;
}

const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ 
  content, 
  className = '',
  allowHtml = false 
}) => {
  const components: Components = {
    // Headings
    h1: ({ children }) => (
      <h1 className="text-2xl font-bold mb-4 mt-6 text-gray-900 dark:text-white">
        {children}
      </h1>
    ),
    h2: ({ children }) => (
      <h2 className="text-xl font-bold mb-3 mt-5 text-gray-900 dark:text-white">
        {children}
      </h2>
    ),
    h3: ({ children }) => (
      <h3 className="text-lg font-bold mb-2 mt-4 text-gray-900 dark:text-white">
        {children}
      </h3>
    ),
    h4: ({ children }) => (
      <h4 className="text-md font-bold mb-2 mt-3 text-gray-900 dark:text-white">
        {children}
      </h4>
    ),
    h5: ({ children }) => (
      <h5 className="text-sm font-bold mb-1 mt-2 text-gray-900 dark:text-white">
        {children}
      </h5>
    ),
    h6: ({ children }) => (
      <h6 className="text-sm font-bold mb-1 mt-1 text-gray-900 dark:text-white">
        {children}
      </h6>
    ),

    // Paragraphs
    p: ({ children }) => (
      <p className="mb-4 last:mb-0 text-gray-700 dark:text-gray-300 leading-relaxed">
        {children}
      </p>
    ),

    // Lists
    ul: ({ children }) => (
      <ul className="mb-4 pl-6 list-disc space-y-1 text-gray-700 dark:text-gray-300">
        {children}
      </ul>
    ),
    ol: ({ children }) => (
      <ol className="mb-4 pl-6 list-decimal space-y-1 text-gray-700 dark:text-gray-300">
        {children}
      </ol>
    ),
    // Note: li is defined in the task list section below to handle both regular and task list items

    // Blockquotes
    blockquote: ({ children }) => (
      <blockquote className="border-l-4 border-gray-300 dark:border-gray-600 pl-4 italic my-4 text-gray-600 dark:text-gray-400">
        {children}
      </blockquote>
    ),

    // Code blocks and inline code
    code: ({ children, className, ...props }) => {
      const match = /language-(\w+)/.exec(className || '');
      const language = match ? match[1] : '';
      
      // Check if it's an inline code element (no language class and no pre parent)
      // In react-markdown v10+, we need to detect inline code differently
      const isInline = !className || !className.includes('language-');
      
      return !isInline && language ? (
        <SyntaxHighlighter
          style={oneDark as any}
          language={language}
          PreTag="div"
          className="rounded-lg overflow-x-auto my-4"
          customStyle={{
            margin: 0,
            borderRadius: '0.5rem',
            backgroundColor: '#1e293b',
          }}
        >
          {String(children).replace(/\n$/, '')}
        </SyntaxHighlighter>
      ) : (
        <code 
          className="bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded text-sm font-mono text-gray-800 dark:text-gray-200"
          {...props}
        >
          {children}
        </code>
      );
    },
    pre: ({ children }) => (
      <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded-lg overflow-x-auto my-4">
        <code className="text-sm text-gray-800 dark:text-gray-200">
          {children}
        </code>
      </pre>
    ),

    // Links
    a: ({ href, children }) => (
      <a 
        href={href} 
        className="text-indigo-600 dark:text-indigo-400 hover:underline" 
        target="_blank" 
        rel="noopener noreferrer"
      >
        {children}
      </a>
    ),

    // Text formatting
    strong: ({ children }) => (
      <strong className="font-semibold text-gray-900 dark:text-white">
        {children}
      </strong>
    ),
    em: ({ children }) => (
      <em className="italic text-gray-700 dark:text-gray-300">
        {children}
      </em>
    ),
    del: ({ children }) => (
      <del className="line-through text-gray-500 dark:text-gray-400">
        {children}
      </del>
    ),
    ins: ({ children }) => (
      <ins className="underline text-gray-700 dark:text-gray-300">
        {children}
      </ins>
    ),
    mark: ({ children }) => (
      <mark className="bg-yellow-200 dark:bg-yellow-800 text-gray-800 dark:text-gray-200 px-1">
        {children}
      </mark>
    ),

    // Horizontal rule
    hr: () => (
      <hr className="my-6 border-gray-200 dark:border-gray-700" />
    ),

    // Tables
    table: ({ children }) => (
      <div className="overflow-x-auto my-4">
        <table className="min-w-full border-collapse border border-gray-300 dark:border-gray-600">
          {children}
        </table>
      </div>
    ),
    thead: ({ children }) => (
      <thead className="bg-gray-50 dark:bg-gray-800">
        {children}
      </thead>
    ),
    tbody: ({ children }) => (
      <tbody>
        {children}
      </tbody>
    ),
    tr: ({ children }) => (
      <tr className="border-b border-gray-200 dark:border-gray-700 last:border-b-0">
        {children}
      </tr>
    ),
    th: ({ children }) => (
      <th className="border border-gray-300 dark:border-gray-600 px-4 py-2 text-left font-semibold text-gray-900 dark:text-white">
        {children}
      </th>
    ),
    td: ({ children }) => (
      <td className="border border-gray-300 dark:border-gray-600 px-4 py-2 text-gray-700 dark:text-gray-300">
        {children}
      </td>
    ),

    // Task lists
    input: ({ type, ...props }: any) => (
      <input
        type={type}
        className="mr-2"
        {...props}
      />
    ),
    li: ({ children, ...props }: any) => {
      const isTaskList = props.className?.includes('task-list-item');
      const checked = props.checked;
      
      if (isTaskList) {
        return (
          <li className="flex items-start mb-1 last:mb-0" {...props}>
            <input
              type="checkbox"
              checked={checked}
              className="mt-1 mr-2"
              readOnly
            />
            <span className={checked ? 'line-through text-gray-500 dark:text-gray-400' : ''}>
              {children}
            </span>
          </li>
        );
      }
      
      return (
        <li className="mb-1 last:mb-0" {...props}>
          {children}
        </li>
      );
    },

    // Images
    img: ({ src, alt, title }) => (
      <div className="my-4">
        <img 
          src={src} 
          alt={alt} 
          title={title}
          className="max-w-full h-auto rounded-lg shadow-md"
        />
        {title && (
          <p className="text-sm text-center text-gray-500 dark:text-gray-400 mt-2">
            {title}
          </p>
        )}
      </div>
    ),

    // HTML content (if allowed)
    div: ({ children, ...props }) => {
      if (allowHtml) {
        return <div {...props}>{children}</div>;
      }
      return (
        <div className="prose prose dark:prose-invert max-w-none" {...props}>
          {children}
        </div>
      );
    },
  };

  return (
    <div className={`text-inherit break-words whitespace-pre-wrap ${className}`}>
      <ReactMarkdown
        components={components}
        rehypePlugins={[]}
        remarkPlugins={[]}
        disallowedElements={allowHtml ? [] : ['script', 'iframe', 'style']}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};

export default MarkdownRenderer;