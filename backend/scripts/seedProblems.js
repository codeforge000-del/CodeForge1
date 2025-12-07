const { pool } = require('../config/db');

// Mock coding problems data
const mockProblems = [
  {
    title: "Two Sum",
    slug: "two-sum",
    difficulty: "Easy",
    description: "Given an array of integers `nums` and an integer `target`, return indices of the two numbers such that they add up to `target`. You may assume that each input would have exactly one solution, and you may not use the same element twice. You can return the answer in any order.",
    constraints: "2 <= nums.length <= 10^4\n-10^9 <= nums[i] <= 10^9\n-10^9 <= target <= 10^9\nOnly one valid answer exists.",
    example: "Input: nums = [2,7,11,15], target = 9\nOutput: [0,1]\nExplanation: Because nums[0] + nums[1] == 9, we return [0, 1].",
    starter_code: "function twoSum(nums, target) {\n    // Your code here\n}",
    solution_code: "function twoSum(nums, target) {\n    const map = new Map();\n    for (let i = 0; i < nums.length; i++) {\n        const complement = target - nums[i];\n        if (map.has(complement)) {\n            return [map.get(complement), i];\n        }\n        map.set(nums[i], i);\n    }\n    return [];\n}",
    test_cases: [
      { input: "[2,7,11,15], 9", expectedOutput: "[0,1]" },
      { input: "[3,2,4], 6", expectedOutput: "[1,2]" },
      { input: "[3,3], 6", expectedOutput: "[0,1]" }
    ],
    tags: ["Array", "Hash Table"]
  },
  {
    title: "Reverse Linked List",
    slug: "reverse-linked-list",
    difficulty: "Easy",
    description: "Given the head of a singly linked list, reverse the list, and return the reversed list.",
    constraints: "The number of nodes in the list is in the range [0, 5000].\n-5000 <= Node.val <= 5000",
    example: "Input: head = [1,2,3,4,5]\nOutput: [5,4,3,2,1]",
    starter_code: "function reverseList(head) {\n    // Your code here\n}",
    solution_code: "function reverseList(head) {\n    let prev = null;\n    let current = head;\n    while (current !== null) {\n        let next = current.next;\n        current.next = prev;\n        prev = current;\n        current = next;\n    }\n    return prev;\n}",
    test_cases: [
      { input: "[1,2,3,4,5]", expectedOutput: "[5,4,3,2,1]" },
      { input: "[1,2]", expectedOutput: "[2,1]" },
      { input: "[]", expectedOutput: "[]" }
    ],
    tags: ["Linked List", "Recursion"]
  },
  {
    title: "Binary Tree Inorder Traversal",
    slug: "binary-tree-inorder-traversal",
    difficulty: "Easy",
    description: "Given the root of a binary tree, return the inorder traversal of its nodes' values.",
    constraints: "The number of nodes in the tree is in the range [0, 100].\n-100 <= Node.val <= 100",
    example: "Input: root = [1,null,2,3]\nOutput: [1,3,2]",
    starter_code: "function inorderTraversal(root) {\n    // Your code here\n}",
    solution_code: "function inorderTraversal(root) {\n    const result = [];\n    \n    function traverse(node) {\n        if (node) {\n            traverse(node.left);\n            result.push(node.val);\n            traverse(node.right);\n        }\n    }\n    \n    traverse(root);\n    return result;\n}",
    test_cases: [
      { input: "[1,null,2,3]", expectedOutput: "[1,3,2]" },
      { input: "[]", expectedOutput: "[]" },
      { input: "[1]", expectedOutput: "[1]" }
    ],
    tags: ["Tree", "Binary Tree", "Depth-First Search"]
  },
  {
    title: "Container With Most Water",
    slug: "container-with-most-water",
    difficulty: "Medium",
    description: "You are given an integer array height of length n. There are n vertical lines drawn such that the two endpoints of the ith line are (i, 0) and (i, height[i]). Find two lines that together with the x-axis form a container, such that the container contains the most water. Return the maximum amount of water a container can store.",
    constraints: "n == height.length\n2 <= n <= 10^5\n0 <= height[i] <= 10^4",
    example: "Input: height = [1,8,6,2,5,4,8,3,7]\nOutput: 49\nExplanation: The above vertical lines are represented by array [1,8,6,2,5,4,8,3,7]. In this case, the max area of water (blue section) the container can contain is 49.",
    starter_code: "function maxArea(height) {\n    // Your code here\n}",
    solution_code: "function maxArea(height) {\n    let left = 0;\n    let right = height.length - 1;\n    let maxWater = 0;\n    \n    while (left < right) {\n        const width = right - left;\n        const minHeight = Math.min(height[left], height[right]);\n        const area = width * minHeight;\n        maxWater = Math.max(maxWater, area);\n        \n        if (height[left] < height[right]) {\n            left++;\n        } else {\n            right--;\n        }\n    }\n    \n    return maxWater;\n}",
    test_cases: [
      { input: "[1,8,6,2,5,4,8,3,7]", expectedOutput: "49" },
      { input: "[1,1]", expectedOutput: "1" }
    ],
    tags: ["Array", "Two Pointers", "Greedy"]
  },
  {
    title: "Merge Intervals",
    slug: "merge-intervals",
    difficulty: "Medium",
    description: "Given an array of intervals where intervals[i] = [start_i, end_i], merge all overlapping intervals, and return an array of the non-overlapping intervals that cover all the intervals in the input.",
    constraints: "1 <= intervals.length <= 10^4\nintervals[i].length == 2\n0 <= start_i <= end_i <= 10^4",
    example: "Input: intervals = [[1,3],[2,6],[8,10],[15,18]]\nOutput: [[1,6],[8,10],[15,18]]\nExplanation: Since intervals [1,3] and [2,6] overlap, merge them into [1,6].",
    starter_code: "function merge(intervals) {\n    // Your code here\n}",
    solution_code: "function merge(intervals) {\n    if (!intervals.length) return [];\n    \n    // Sort intervals by start time\n    intervals.sort((a, b) => a[0] - b[0]);\n    \n    const merged = [intervals[0]];\n    \n    for (let i = 1; i < intervals.length; i++) {\n        const current = intervals[i];\n        const last = merged[merged.length - 1];\n        \n        if (current[0] <= last[1]) {\n            // Overlapping intervals, merge them\n            last[1] = Math.max(last[1], current[1]);\n        } else {\n            // Non-overlapping interval, add it to the list\n            merged.push(current);\n        }\n    }\n    \n    return merged;\n}",
    test_cases: [
      { input: "[[1,3],[2,6],[8,10],[15,18]]", expectedOutput: "[[1,6],[8,10],[15,18]]" },
      { input: "[[1,4],[4,5]]", expectedOutput: "[[1,5]]" }
    ],
    tags: ["Array", "Sorting"]
  }
];

const seedProblems = async () => {
  try {
    console.log('Seeding mock problems...');
    
    for (const problem of mockProblems) {
      const query = `
        INSERT INTO coding_problems 
        (title, slug, difficulty, description, constraints, example, starter_code, solution_code, test_cases, tags) 
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT (slug) DO NOTHING
      `;
      
      const values = [
        problem.title,
        problem.slug,
        problem.difficulty,
        problem.description,
        problem.constraints,
        problem.example,
        problem.starter_code,
        problem.solution_code,
        JSON.stringify(problem.test_cases),
        problem.tags
      ];
      
      await pool.query(query, values);
      console.log(`✓ Seeded problem: ${problem.title}`);
    }
    
    console.log('All mock problems seeded successfully!');
    process.exit(0);
  } catch (err) {
    console.error('Error seeding problems:', err);
    process.exit(1);
  }
};

seedProblems();