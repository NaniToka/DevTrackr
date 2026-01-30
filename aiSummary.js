// aiSummary.js - Real AI summary with actual user logs

const HUGGING_FACE_API_KEY = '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';
const HF_API_URL = 'https://api-inference.huggingface.co/models/facebook/bart-large-cnn';

/**
 * Get user logs from localStorage
 */
function getUserLogs() {
  try {
    const logsJson = localStorage.getItem('devtrackr_logs');
    const allLogs = logsJson ? JSON.parse(logsJson) : [];
    
    // Get current user
    const user = firebase.auth().currentUser;
    if (!user) return [];
    
    // Filter logs for current user
    return allLogs.filter((log) => log.userId === user.uid);
  } catch (error) {
    console.error('Error getting logs:', error);
    return [];
  }
}

/**
 * Format logs into readable text for AI
 */
function formatLogsForAI(logs) {
  if (!logs || logs.length === 0) {
    return 'No logs available.';
  }

  // Sort by date descending and take last 7
  logs.sort((a, b) => new Date(b.date) - new Date(a.date));
  const recentLogs = logs.slice(0, 7);

  // Format as readable text
  const formattedText = recentLogs
    .map((log) => {
      return `${log.date} [${log.tag}]: ${log.title}. Details: ${log.desc}`;
    })
    .join('. ');

  return formattedText;
}

/**
 * Call Hugging Face API to generate summary
 */
async function callHuggingFaceAPI(inputText) {
  try {
    if (!inputText || inputText.length < 30) {
      return {
        error: true,
        message: 'Not enough logs to summarize. Add more logs and try again.',
      };
    }

    const response = await fetch(HF_API_URL, {
      headers: { Authorization: `Bearer ${HUGGING_FACE_API_KEY}` },
      method: 'POST',
      body: JSON.stringify({
        inputs: inputText,
        parameters: {
          max_length: 150,
          min_length: 50,
        },
      }),
    });

    const result = await response.json();

    if (result.error) {
      console.error('Hugging Face API Error:', result.error);
      return {
        error: true,
        message: result.error[0]?.message || 'API error occurred',
      };
    }

    return {
      error: false,
      summary: result[0]?.summary_text || 'Summary generation failed',
    };
  } catch (error) {
    console.error('Network error:', error);
    return {
      error: true,
      message: error.message,
    };
  }
}

/**
 * Generate motivational message based on logs
 */
function getMotivationalMessage(logs) {
  if (!logs || logs.length === 0) {
    return '🚀 Start your coding journey today! Add your first log!';
  }

  const tags = {};
  logs.forEach((log) => {
    tags[log.tag] = (tags[log.tag] || 0) + 1;
  });

  const mainTag = Object.entries(tags).sort((a, b) => b[1] - a[1])[0][0];
  const logCount = logs.length;

  if (logCount < 3) {
    return `💪 Great start! You've logged ${logCount} sessions focusing on ${mainTag}. Keep it up!`;
  } else if (logCount < 7) {
    return `🔥 Amazing dedication! ${logCount} logs in your journey, mainly working on ${mainTag}. You're on fire!`;
  } else if (logCount < 14) {
    return `👑 Legend status unlocked! ${logCount} consecutive coding sessions. Your focus on ${mainTag} is paying off!`;
  } else {
    return `🏆 You're unstoppable! ${logCount} logs and counting. ${mainTag} expertise is growing. Keep pushing!`;
  }
}

/**
 * Main function to generate weekly summary
 */
async function generateWeeklySummary() {
  const summaryDiv = document.getElementById('summary-text');

  if (!summaryDiv) {
    console.error('summary-text element not found');
    return;
  }

  try {
    // Show loading state
    summaryDiv.innerText = '🤖 Generating AI summary from your logs...';
    summaryDiv.style.color = '#0284c7';

    // Get user logs
    const userLogs = getUserLogs();

    if (!userLogs || userLogs.length === 0) {
      summaryDiv.innerText =
        '❌ No logs found. Add some daily logs first to see AI summary.';
      summaryDiv.style.color = '#ef4444';
      return;
    }

    // Format logs for AI
    const logsText = formatLogsForAI(userLogs);

    // Call AI API
    const aiResult = await callHuggingFaceAPI(logsText);

    if (aiResult.error) {
      // Fallback: show manual summary
      const motivational = getMotivationalMessage(userLogs);
      const tags = {};
      userLogs.forEach((log) => {
        tags[log.tag] = (tags[log.tag] || 0) + 1;
      });

      let tagSummary = Object.entries(tags)
        .sort((a, b) => b[1] - a[1])
        .map(([tag, count]) => `${count} ${tag}`)
        .join(', ');

      summaryDiv.innerText =
        `This week you logged ${userLogs.length} coding sessions: ${tagSummary}.\n\n${motivational}\n\n💡 Tip: Keep documenting your progress daily for better insights.`;
      summaryDiv.style.color = '#065f46';
    } else {
      // Show AI summary with motivational message
      const motivational = getMotivationalMessage(userLogs);
      summaryDiv.innerText = `✅ AI Analysis:\n${aiResult.summary}\n\n${motivational}`;
      summaryDiv.style.color = '#059669';
    }
  } catch (error) {
    console.error('Error:', error);
    summaryDiv.innerText = `❌ Error: ${error.message}`;
    summaryDiv.style.color = '#dc2626';
  }
}

/**
 * Setup event listener for button click
 */
document.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('btn-generate-summary');
  if (btn) {
    btn.addEventListener('click', generateWeeklySummary);
  } else {
    console.warn('btn-generate-summary not found');
  }
});

// Export for use in other files
window.generateWeeklySummary = generateWeeklySummary;
window.callHuggingFaceAPI = callHuggingFaceAPI;
