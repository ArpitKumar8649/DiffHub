export type Commit = {
  sha: string;
  message: string;
  timestamp: string;
  author: string;
  oldContent: string;
  newContent: string;
};

const v1 = `function greet(name) {
  console.log("Hello " + name);
}

greet("world");
`;

const v2 = `function greet(name) {
  // Add a friendly emoji
  console.log(\`Hello, \${name}! 👋\`);
}

greet("world");
`;

const v3 = `function greet(name = "friend") {
  // Add a friendly emoji
  console.log(\`Hello, \${name}! 👋\`);
}

greet("world");
greet();
`;

const v4 = `interface GreetOptions {
  excited?: boolean;
}

function greet(name: string = "friend", opts: GreetOptions = {}) {
  const punct = opts.excited ? "!!" : "!";
  console.log(\`Hello, \${name}\${punct} 👋\`);
}

greet("world", { excited: true });
greet();
`;

export const HEAD_CONTENT = v4;

export const MOCK_COMMITS: Commit[] = [
  {
    sha: "a91f2d7",
    message: "refactor: convert to TypeScript with options",
    timestamp: "10:45 AM",
    author: "you",
    oldContent: v3,
    newContent: v4,
  },
  {
    sha: "5c3e8b1",
    message: "feat: default name parameter",
    timestamp: "10:12 AM",
    author: "you",
    oldContent: v2,
    newContent: v3,
  },
  {
    sha: "e3b0c44",
    message: "chore: initial greet function",
    timestamp: "09:58 AM",
    author: "you",
    oldContent: v1,
    newContent: v2,
  },
];
