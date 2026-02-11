'use client'

import { useState, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { Loader2, Upload, ChevronDown, ChevronUp, Copy, Check, FileText, AlertCircle, Download, X } from 'lucide-react'

// Theme colors - Monokai
const THEME_VARS = {
  '--background': '70 10% 12%',
  '--foreground': '60 30% 96%',
  '--card': '70 10% 16%',
  '--card-foreground': '60 30% 96%',
  '--popover': '70 10% 16%',
  '--popover-foreground': '60 30% 96%',
  '--primary': '52 100% 62%',
  '--primary-foreground': '70 10% 10%',
  '--secondary': '70 10% 22%',
  '--secondary-foreground': '60 30% 96%',
  '--muted': '70 10% 26%',
  '--muted-foreground': '50 6% 58%',
  '--accent': '80 80% 50%',
  '--accent-foreground': '70 10% 10%',
  '--destructive': '338 95% 55%',
  '--destructive-foreground': '60 30% 96%',
  '--border': '70 8% 22%',
  '--input': '70 8% 28%',
  '--ring': '52 100% 62%',
  '--radius': '0rem',
} as React.CSSProperties

const AGENT_ID = '698c829e29654a932fc7fee6'

// TypeScript interfaces
interface Issue {
  severity: 'critical' | 'high' | 'medium' | 'low'
  title: string
  file: string
  line: string
  description: string
  code_snippet: string
  suggestion: string
}

interface CodeReviewResponse {
  summary: {
    total_issues: number
    critical: number
    high: number
    medium: number
    low: number
  }
  categories: {
    quality: Issue[]
    security: Issue[]
    performance: Issue[]
    best_practices: Issue[]
    bugs: Issue[]
    documentation: Issue[]
  }
}

// Severity badge component
function SeverityBadge({ severity }: { severity: string }) {
  const colors = {
    critical: 'bg-destructive text-destructive-foreground',
    high: 'bg-[hsl(35,100%,50%)] text-white',
    medium: 'bg-primary text-primary-foreground',
    low: 'bg-[hsl(190,81%,67%)] text-black',
  }

  return (
    <Badge className={`${colors[severity as keyof typeof colors] || colors.low} font-mono text-xs uppercase px-2 py-1`}>
      {severity}
    </Badge>
  )
}

// Code block component with syntax highlighting
function CodeBlock({ code, title }: { code: string; title?: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="relative">
      {title && <div className="text-xs font-mono text-muted-foreground mb-2">{title}</div>}
      <div className="bg-[hsl(70,10%,10%)] border border-border p-4 relative">
        <Button
          size="sm"
          variant="ghost"
          className="absolute top-2 right-2 h-7 w-7 p-0"
          onClick={handleCopy}
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
        </Button>
        <pre className="font-mono text-xs text-foreground overflow-x-auto pr-10">
          {code.split('\n').map((line, i) => (
            <div key={i} className="flex">
              <span className="text-muted-foreground select-none mr-4 text-right w-8">{i + 1}</span>
              <span className="flex-1">{line || ' '}</span>
            </div>
          ))}
        </pre>
      </div>
    </div>
  )
}

// Issue card component
function IssueCard({ issue, index }: { issue: Issue; index: number }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <Card className="border-border hover:border-primary/50 transition-colors">
      <CardHeader
        className="cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <SeverityBadge severity={issue.severity} />
              <span className="text-xs font-mono text-muted-foreground">
                {issue.file}:{issue.line}
              </span>
            </div>
            <CardTitle className="text-base font-semibold">{issue.title}</CardTitle>
          </div>
          {expanded ? <ChevronUp className="h-5 w-5 text-muted-foreground" /> : <ChevronDown className="h-5 w-5 text-muted-foreground" />}
        </div>
      </CardHeader>

      {expanded && (
        <CardContent className="space-y-4 pt-0">
          <div>
            <h4 className="text-sm font-semibold mb-2">Description</h4>
            <p className="text-sm text-muted-foreground">{issue.description}</p>
          </div>

          {issue.code_snippet && (
            <div>
              <h4 className="text-sm font-semibold mb-2">Problem Code</h4>
              <CodeBlock code={issue.code_snippet} />
            </div>
          )}

          {issue.suggestion && (
            <div>
              <h4 className="text-sm font-semibold mb-2">Suggested Fix</h4>
              <CodeBlock code={issue.suggestion} />
            </div>
          )}
        </CardContent>
      )}
    </Card>
  )
}

// Main component
export default function Home() {
  const [inputMode, setInputMode] = useState<'upload' | 'paste'>('paste')
  const [codeContent, setCodeContent] = useState('')
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([])
  const [selectedCategories, setSelectedCategories] = useState<string[]>([
    'quality', 'security', 'performance', 'best_practices', 'bugs', 'documentation'
  ])
  const [reviewResults, setReviewResults] = useState<CodeReviewResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activeCategory, setActiveCategory] = useState('quality')
  const [dragActive, setDragActive] = useState(false)
  const [useSampleData, setUseSampleData] = useState(false)

  // Sample data for demonstration
  const sampleData: CodeReviewResponse = {
    summary: {
      total_issues: 12,
      critical: 2,
      high: 3,
      medium: 5,
      low: 2
    },
    categories: {
      security: [
        {
          severity: 'critical',
          title: 'SQL Injection Vulnerability',
          file: 'server.js',
          line: '45',
          description: 'Direct string concatenation in SQL query allows SQL injection attacks. User input is not sanitized or parameterized.',
          code_snippet: 'const query = "SELECT * FROM users WHERE id = " + userId;',
          suggestion: 'const query = "SELECT * FROM users WHERE id = ?";\\ndb.query(query, [userId]);'
        },
        {
          severity: 'high',
          title: 'Hardcoded API Key',
          file: 'config.js',
          line: '12',
          description: 'API key is hardcoded in source code. This exposes sensitive credentials in version control.',
          code_snippet: 'const API_KEY = "sk_live_abcd1234efgh5678";',
          suggestion: 'const API_KEY = process.env.API_KEY;'
        }
      ],
      quality: [
        {
          severity: 'medium',
          title: 'Function Too Complex',
          file: 'utils.js',
          line: '78',
          description: 'Function has cyclomatic complexity of 15. Consider breaking it into smaller, more focused functions.',
          code_snippet: 'function processData(data) {\\n  if (data) {\\n    if (data.length > 0) {\\n      // 50 more lines...\\n    }\\n  }\\n}',
          suggestion: 'function processData(data) {\\n  if (!isValidData(data)) return;\\n  return transformData(data);\\n}\\n\\nfunction isValidData(data) {\\n  return data && data.length > 0;\\n}'
        },
        {
          severity: 'low',
          title: 'Variable Naming Convention',
          file: 'app.js',
          line: '23',
          description: 'Variable name does not follow camelCase convention. Use descriptive, camelCase names.',
          code_snippet: 'let user_data = fetchUser();',
          suggestion: 'let userData = fetchUser();'
        }
      ],
      performance: [
        {
          severity: 'high',
          title: 'N+1 Query Problem',
          file: 'api.js',
          line: '156',
          description: 'Loop executes database query for each item. This causes N+1 queries and poor performance.',
          code_snippet: 'users.forEach(user => {\\n  const posts = db.query("SELECT * FROM posts WHERE user_id = ?", user.id);\\n});',
          suggestion: 'const userIds = users.map(u => u.id);\\nconst posts = db.query("SELECT * FROM posts WHERE user_id IN (?)", userIds);'
        },
        {
          severity: 'medium',
          title: 'Unnecessary Re-renders',
          file: 'Component.jsx',
          line: '34',
          description: 'Component re-renders unnecessarily. Use React.memo or useMemo to optimize.',
          code_snippet: 'function List({ items }) {\\n  return items.map(item => <Item key={item.id} data={item} />);\\n}',
          suggestion: 'const List = React.memo(function List({ items }) {\\n  return items.map(item => <Item key={item.id} data={item} />);\\n});'
        }
      ],
      best_practices: [
        {
          severity: 'medium',
          title: 'Missing Error Handling',
          file: 'index.js',
          line: '89',
          description: 'Async function lacks error handling. Always wrap async operations in try-catch blocks.',
          code_snippet: 'async function fetchData() {\\n  const res = await fetch("/api/data");\\n  return res.json();\\n}',
          suggestion: 'async function fetchData() {\\n  try {\\n    const res = await fetch("/api/data");\\n    return res.json();\\n  } catch (error) {\\n    console.error("Fetch failed:", error);\\n    throw error;\\n  }\\n}'
        },
        {
          severity: 'low',
          title: 'Use Const Instead of Let',
          file: 'helpers.js',
          line: '67',
          description: 'Variable is never reassigned. Use const instead of let for immutable bindings.',
          code_snippet: 'let result = calculateTotal(items);',
          suggestion: 'const result = calculateTotal(items);'
        }
      ],
      bugs: [
        {
          severity: 'critical',
          title: 'Null Reference Exception',
          file: 'processor.js',
          line: '123',
          description: 'Property access on potentially null object. This will throw runtime error if object is null.',
          code_snippet: 'const name = user.profile.name;',
          suggestion: 'const name = user?.profile?.name ?? "Unknown";'
        },
        {
          severity: 'high',
          title: 'Array Index Out of Bounds',
          file: 'parser.js',
          line: '201',
          description: 'Accessing array without checking length. May cause undefined access.',
          code_snippet: 'const first = items[0];\\nconst second = items[1];',
          suggestion: 'const first = items[0];\\nconst second = items.length > 1 ? items[1] : null;'
        }
      ],
      documentation: [
        {
          severity: 'low',
          title: 'Missing JSDoc Comment',
          file: 'api.js',
          line: '45',
          description: 'Public API function lacks documentation. Add JSDoc comments for better maintainability.',
          code_snippet: 'export function processPayment(amount, userId) {\\n  // implementation\\n}',
          suggestion: '/**\\n * Process payment for a user\\n * @param {number} amount - Payment amount in cents\\n * @param {string} userId - User identifier\\n * @returns {Promise<PaymentResult>}\\n */\\nexport function processPayment(amount, userId) {\\n  // implementation\\n}'
        }
      ]
    }
  }

  // Load sample data
  const loadSampleData = useCallback(() => {
    if (useSampleData) {
      setCodeContent(`// Sample JavaScript Code
async function fetchUserData(userId) {
  const query = "SELECT * FROM users WHERE id = " + userId;
  const result = await db.query(query);
  return result[0].name;
}

const API_KEY = "sk_live_abcd1234efgh5678";`)
      setReviewResults(sampleData)
    } else {
      setCodeContent('')
      setReviewResults(null)
    }
  }, [useSampleData])

  // File handling
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragActive(false)

    const files = Array.from(e.dataTransfer.files).filter(file => {
      const ext = file.name.split('.').pop()?.toLowerCase()
      return ['js', 'ts', 'jsx', 'tsx', 'py', 'java', 'go', 'rb', 'php', 'cs', 'cpp', 'c', 'h'].includes(ext || '')
    })

    setUploadedFiles(prev => [...prev, ...files])

    // Read file contents
    files.forEach(file => {
      const reader = new FileReader()
      reader.onload = (e) => {
        const content = e.target?.result as string
        setCodeContent(prev => prev + `\n\n// File: ${file.name}\n${content}`)
      }
      reader.readAsText(file)
    })
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragActive(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragActive(false)
  }, [])

  const removeFile = (index: number) => {
    setUploadedFiles(prev => prev.filter((_, i) => i !== index))
  }

  // Review code
  const handleReviewCode = async () => {
    if (!codeContent.trim()) {
      setError('Please provide code to review')
      return
    }

    setLoading(true)
    setError(null)

    try {
      const categories = selectedCategories.join(', ')
      const message = `Review this code focusing on: ${categories}\n\nCode:\n${codeContent}`

      const result = await callAIAgent(message, AGENT_ID)

      if (result.success) {
        const agentData = result?.response?.result

        // Parse response - handle both direct object and stringified JSON
        let parsedData: CodeReviewResponse
        if (typeof agentData === 'string') {
          parsedData = JSON.parse(agentData)
        } else {
          parsedData = agentData as CodeReviewResponse
        }

        setReviewResults(parsedData)
      } else {
        setError('Failed to analyze code. Please try again.')
      }
    } catch (err) {
      setError('An error occurred during analysis: ' + (err instanceof Error ? err.message : 'Unknown error'))
    } finally {
      setLoading(false)
    }
  }

  // Export report
  const handleExport = () => {
    if (!reviewResults) return

    const report = JSON.stringify(reviewResults, null, 2)
    const blob = new Blob([report], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `code-review-${Date.now()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  // Clear and reset
  const handleClear = () => {
    setCodeContent('')
    setUploadedFiles([])
    setReviewResults(null)
    setError(null)
    setUseSampleData(false)
  }

  // Toggle category
  const toggleCategory = (category: string) => {
    setSelectedCategories(prev =>
      prev.includes(category)
        ? prev.filter(c => c !== category)
        : [...prev, category]
    )
  }

  // Effect for sample data
  useState(() => {
    loadSampleData()
  })

  return (
    <div style={THEME_VARS} className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FileText className="h-6 w-6 text-primary" />
            <h1 className="text-xl font-bold font-sans">Code Review Agent</h1>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <label htmlFor="sample-toggle" className="text-sm text-muted-foreground cursor-pointer">
                Sample Data
              </label>
              <Button
                id="sample-toggle"
                variant={useSampleData ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  const newValue = !useSampleData
                  setUseSampleData(newValue)
                  if (newValue) {
                    loadSampleData()
                  } else {
                    handleClear()
                  }
                }}
                className="h-8"
              >
                {useSampleData ? 'ON' : 'OFF'}
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        <div className="grid lg:grid-cols-5 gap-6">
          {/* Input Panel */}
          <div className="lg:col-span-2 space-y-4">
            <Card className="border-border">
              <CardHeader>
                <CardTitle className="text-lg">Input Code</CardTitle>
                <CardDescription>Upload files or paste code for review</CardDescription>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Tab Switcher */}
                <Tabs value={inputMode} onValueChange={(v) => setInputMode(v as 'upload' | 'paste')}>
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="upload">Upload Files</TabsTrigger>
                    <TabsTrigger value="paste">Paste Code</TabsTrigger>
                  </TabsList>

                  <TabsContent value="upload" className="space-y-4">
                    {/* Drag-drop zone */}
                    <div
                      onDrop={handleDrop}
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      className={`border-2 border-dashed p-8 text-center transition-colors ${
                        dragActive ? 'border-primary bg-primary/10' : 'border-border'
                      }`}
                    >
                      <Upload className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground mb-1">
                        Drag & drop code files here
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Supported: .js, .ts, .py, .java, .go, .rb, .php, .cs, .cpp
                      </p>
                    </div>

                    {/* Uploaded files list */}
                    {uploadedFiles.length > 0 && (
                      <div className="space-y-2">
                        {uploadedFiles.map((file, i) => (
                          <div key={i} className="flex items-center justify-between p-2 bg-muted border border-border">
                            <div className="flex items-center gap-2">
                              <FileText className="h-4 w-4 text-primary" />
                              <span className="text-sm font-mono">{file.name}</span>
                              <Badge variant="secondary" className="text-xs">
                                {file.name.split('.').pop()?.toUpperCase()}
                              </Badge>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeFile(i)}
                              className="h-6 w-6 p-0"
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="paste">
                    <Textarea
                      placeholder="Paste your code here..."
                      value={codeContent}
                      onChange={(e) => setCodeContent(e.target.value)}
                      className="font-mono text-sm min-h-[300px] bg-input border-border"
                    />
                    <p className="text-xs text-muted-foreground mt-2">
                      Maximum 500 lines
                    </p>
                  </TabsContent>
                </Tabs>

                {/* Review Focus Checkboxes */}
                <div>
                  <h3 className="text-sm font-semibold mb-3">Review Focus</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'quality', label: 'Quality' },
                      { id: 'security', label: 'Security' },
                      { id: 'performance', label: 'Performance' },
                      { id: 'best_practices', label: 'Best Practices' },
                      { id: 'bugs', label: 'Bugs' },
                      { id: 'documentation', label: 'Documentation' },
                    ].map(({ id, label }) => (
                      <div key={id} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id={id}
                          checked={selectedCategories.includes(id)}
                          onChange={() => toggleCategory(id)}
                          className="h-4 w-4 accent-primary"
                        />
                        <label htmlFor={id} className="text-sm cursor-pointer">
                          {label}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Error display */}
                {error && (
                  <div className="flex items-start gap-2 p-3 bg-destructive/10 border border-destructive text-destructive">
                    <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    <p className="text-sm">{error}</p>
                  </div>
                )}

                {/* Review button */}
                <Button
                  onClick={handleReviewCode}
                  disabled={loading || !codeContent.trim()}
                  className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                  size="lg"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Analyzing Code...
                    </>
                  ) : (
                    'Review Code'
                  )}
                </Button>
              </CardContent>
            </Card>

            {/* Agent status */}
            <Card className="border-border">
              <CardHeader>
                <CardTitle className="text-sm">Agent Status</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <div className={`h-2 w-2 rounded-full ${loading ? 'bg-primary animate-pulse' : 'bg-accent'}`} />
                  <span className="text-xs font-mono text-muted-foreground">
                    Code Review Agent
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  {loading ? 'Analyzing your code...' : 'Ready for review'}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Results Panel */}
          <div className="lg:col-span-3">
            {reviewResults ? (
              <div className="space-y-4">
                {/* Summary Header */}
                <Card className="border-border">
                  <CardHeader>
                    <CardTitle className="text-lg">Review Results</CardTitle>
                    <CardDescription>Found {reviewResults?.summary?.total_issues ?? 0} issues</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="text-center">
                        <div className="text-3xl font-bold text-destructive">
                          {reviewResults?.summary?.critical ?? 0}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">Critical</div>
                      </div>
                      <div className="text-center">
                        <div className="text-3xl font-bold text-[hsl(35,100%,50%)]">
                          {reviewResults?.summary?.high ?? 0}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">High</div>
                      </div>
                      <div className="text-center">
                        <div className="text-3xl font-bold text-primary">
                          {reviewResults?.summary?.medium ?? 0}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">Medium</div>
                      </div>
                      <div className="text-center">
                        <div className="text-3xl font-bold text-[hsl(190,81%,67%)]">
                          {reviewResults?.summary?.low ?? 0}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">Low</div>
                      </div>
                    </div>
                  </CardContent>
                  <CardFooter className="flex gap-2">
                    <Button onClick={handleExport} variant="secondary" className="flex-1">
                      <Download className="h-4 w-4 mr-2" />
                      Export Report
                    </Button>
                    <Button onClick={handleClear} variant="outline" className="flex-1">
                      Clear & New Review
                    </Button>
                  </CardFooter>
                </Card>

                {/* Category Tabs */}
                <Card className="border-border">
                  <CardContent className="p-0">
                    <Tabs value={activeCategory} onValueChange={setActiveCategory}>
                      <div className="border-b border-border px-6 pt-6">
                        <TabsList className="grid w-full grid-cols-3 lg:grid-cols-6">
                          <TabsTrigger value="quality" className="text-xs">
                            Quality
                            {Array.isArray(reviewResults?.categories?.quality) && reviewResults.categories.quality.length > 0 && (
                              <Badge variant="secondary" className="ml-1 text-xs">
                                {reviewResults.categories.quality.length}
                              </Badge>
                            )}
                          </TabsTrigger>
                          <TabsTrigger value="security" className="text-xs">
                            Security
                            {Array.isArray(reviewResults?.categories?.security) && reviewResults.categories.security.length > 0 && (
                              <Badge variant="secondary" className="ml-1 text-xs">
                                {reviewResults.categories.security.length}
                              </Badge>
                            )}
                          </TabsTrigger>
                          <TabsTrigger value="performance" className="text-xs">
                            Performance
                            {Array.isArray(reviewResults?.categories?.performance) && reviewResults.categories.performance.length > 0 && (
                              <Badge variant="secondary" className="ml-1 text-xs">
                                {reviewResults.categories.performance.length}
                              </Badge>
                            )}
                          </TabsTrigger>
                          <TabsTrigger value="best_practices" className="text-xs">
                            Best Practices
                            {Array.isArray(reviewResults?.categories?.best_practices) && reviewResults.categories.best_practices.length > 0 && (
                              <Badge variant="secondary" className="ml-1 text-xs">
                                {reviewResults.categories.best_practices.length}
                              </Badge>
                            )}
                          </TabsTrigger>
                          <TabsTrigger value="bugs" className="text-xs">
                            Bugs
                            {Array.isArray(reviewResults?.categories?.bugs) && reviewResults.categories.bugs.length > 0 && (
                              <Badge variant="secondary" className="ml-1 text-xs">
                                {reviewResults.categories.bugs.length}
                              </Badge>
                            )}
                          </TabsTrigger>
                          <TabsTrigger value="documentation" className="text-xs">
                            Docs
                            {Array.isArray(reviewResults?.categories?.documentation) && reviewResults.categories.documentation.length > 0 && (
                              <Badge variant="secondary" className="ml-1 text-xs">
                                {reviewResults.categories.documentation.length}
                              </Badge>
                            )}
                          </TabsTrigger>
                        </TabsList>
                      </div>

                      <ScrollArea className="h-[600px]">
                        <div className="p-6">
                          {['quality', 'security', 'performance', 'best_practices', 'bugs', 'documentation'].map(category => (
                            <TabsContent key={category} value={category} className="mt-0 space-y-3">
                              {Array.isArray(reviewResults?.categories?.[category as keyof typeof reviewResults.categories]) &&
                               reviewResults.categories[category as keyof typeof reviewResults.categories].length > 0 ? (
                                reviewResults.categories[category as keyof typeof reviewResults.categories].map((issue, i) => (
                                  <IssueCard key={i} issue={issue} index={i} />
                                ))
                              ) : (
                                <div className="text-center py-12 text-muted-foreground">
                                  <Check className="h-12 w-12 mx-auto mb-3 text-accent" />
                                  <p className="text-sm">No issues found in this category</p>
                                </div>
                              )}
                            </TabsContent>
                          ))}
                        </div>
                      </ScrollArea>
                    </Tabs>
                  </CardContent>
                </Card>
              </div>
            ) : (
              /* Empty State */
              <Card className="border-border h-full min-h-[600px] flex items-center justify-center">
                <CardContent className="text-center py-12">
                  <FileText className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
                  <h3 className="text-lg font-semibold mb-2">No Review Yet</h3>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto mb-6">
                    {useSampleData
                      ? 'Click "Review Code" to analyze the sample code on the left'
                      : 'Upload code files or paste your code, then click "Review Code" to get started'
                    }
                  </p>
                  <div className="flex flex-col gap-2 text-xs text-muted-foreground">
                    <p>The agent will analyze your code for:</p>
                    <div className="grid grid-cols-2 gap-2 max-w-sm mx-auto mt-2">
                      <div className="flex items-center gap-2">
                        <Check className="h-3 w-3 text-accent" />
                        Code Quality
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="h-3 w-3 text-accent" />
                        Security Issues
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="h-3 w-3 text-accent" />
                        Performance
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="h-3 w-3 text-accent" />
                        Best Practices
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="h-3 w-3 text-accent" />
                        Bug Detection
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="h-3 w-3 text-accent" />
                        Documentation
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
