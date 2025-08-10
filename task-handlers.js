// Specialized Task Handlers for Complex Operations
// Handles specific task types with detailed implementation

class TaskHandlers {
    constructor() {
        this.handlers = new Map();
        this.initializeHandlers();
    }

    initializeHandlers() {
        // Register specialized handlers
        this.handlers.set('create_spreadsheet', this.handleCreateSpreadsheet.bind(this));
        this.handlers.set('job_search', this.handleJobSearch.bind(this));
        this.handlers.set('data_collection', this.handleDataCollection.bind(this));
        this.handlers.set('form_automation', this.handleFormAutomation.bind(this));
    }

    async detectTaskType(taskDescription) {
        const taskLower = taskDescription.toLowerCase();
        
        if (taskLower.includes('sheet') || taskLower.includes('spreadsheet')) {
            return 'create_spreadsheet';
        }
        if (taskLower.includes('job') && (taskLower.includes('remote') || taskLower.includes('tech'))) {
            return 'job_search';
        }
        if (taskLower.includes('collect') || taskLower.includes('gather') || taskLower.includes('list')) {
            return 'data_collection';
        }
        if (taskLower.includes('fill') || taskLower.includes('form')) {
            return 'form_automation';
        }
        
        return 'general';
    }

    async executeTask(taskDescription, context) {
        const taskType = await this.detectTaskType(taskDescription);
        
        if (this.handlers.has(taskType)) {
            return await this.handlers.get(taskType)(taskDescription, context);
        }
        
        return this.handleGeneralTask(taskDescription, context);
    }

    async handleCreateSpreadsheet(taskDescription, context) {
        console.log('Handling spreadsheet creation task');
        
        // Parse what kind of spreadsheet is needed
        const isJobLinks = taskDescription.toLowerCase().includes('job');
        const isRemoteJobs = taskDescription.toLowerCase().includes('remote');
        const isTechJobs = taskDescription.toLowerCase().includes('tech');
        
        if (isJobLinks && isRemoteJobs && isTechJobs) {
            // Prepare the data for tech remote job sites
            const jobSites = this.getTechRemoteJobSites();
            
            // Create execution plan
            const plan = {
                steps: [
                    {
                        action: 'navigate',
                        url: 'https://sheets.google.com',
                        description: 'Navigate to Google Sheets'
                    },
                    {
                        action: 'wait',
                        duration: 2000,
                        description: 'Wait for page to load'
                    },
                    {
                        action: 'click',
                        selector: 'Blank spreadsheet',
                        description: 'Create new blank spreadsheet'
                    },
                    {
                        action: 'wait',
                        duration: 2000,
                        description: 'Wait for spreadsheet to open'
                    },
                    {
                        action: 'type',
                        selector: 'A1',
                        text: 'Site Name',
                        description: 'Add header for site name'
                    },
                    {
                        action: 'press_tab',
                        description: 'Move to next cell'
                    },
                    {
                        action: 'type',
                        selector: 'B1',
                        text: 'URL',
                        description: 'Add header for URL'
                    },
                    {
                        action: 'press_tab',
                        description: 'Move to next cell'
                    },
                    {
                        action: 'type',
                        selector: 'C1',
                        text: 'Description',
                        description: 'Add header for description'
                    },
                    {
                        action: 'press_tab',
                        description: 'Move to next cell'
                    },
                    {
                        action: 'type',
                        selector: 'D1',
                        text: 'Job Types',
                        description: 'Add header for job types'
                    }
                ]
            };
            
            // Add data rows
            let row = 2;
            for (const site of jobSites) {
                plan.steps.push(
                    {
                        action: 'click',
                        selector: `A${row}`,
                        description: `Click cell A${row}`
                    },
                    {
                        action: 'type',
                        text: site.name,
                        description: `Enter site name: ${site.name}`
                    },
                    {
                        action: 'press_tab',
                        description: 'Move to URL column'
                    },
                    {
                        action: 'type',
                        text: site.url,
                        description: `Enter URL: ${site.url}`
                    },
                    {
                        action: 'press_tab',
                        description: 'Move to description column'
                    },
                    {
                        action: 'type',
                        text: site.description,
                        description: `Enter description`
                    },
                    {
                        action: 'press_tab',
                        description: 'Move to job types column'
                    },
                    {
                        action: 'type',
                        text: site.jobTypes,
                        description: `Enter job types`
                    }
                );
                row++;
            }
            
            // Add formatting
            plan.steps.push(
                {
                    action: 'select_range',
                    range: 'A1:D1',
                    description: 'Select header row'
                },
                {
                    action: 'format_bold',
                    description: 'Make headers bold'
                },
                {
                    action: 'auto_resize',
                    description: 'Auto-resize columns'
                }
            );
            
            return {
                success: true,
                plan,
                data: jobSites,
                message: 'Spreadsheet creation plan ready'
            };
        }
        
        return {
            success: false,
            message: 'Unsupported spreadsheet type'
        };
    }

    getTechRemoteJobSites() {
        return [
            {
                name: 'Remote.co',
                url: 'https://remote.co/remote-jobs/developer/',
                description: 'Curated remote tech jobs from verified companies',
                jobTypes: 'Software Development, DevOps, Data Science'
            },
            {
                name: 'We Work Remotely',
                url: 'https://weworkremotely.com/categories/remote-programming-jobs',
                description: 'Largest remote work community with tech focus',
                jobTypes: 'Full-Stack, Frontend, Backend, Mobile'
            },
            {
                name: 'RemoteOK',
                url: 'https://remoteok.io/remote-dev-jobs',
                description: 'Global remote job board with salary info',
                jobTypes: 'Engineering, AI/ML, Blockchain, Web3'
            },
            {
                name: 'AngelList',
                url: 'https://angel.co/jobs',
                description: 'Startup jobs with equity options',
                jobTypes: 'Startup Engineering, Product, Design'
            },
            {
                name: 'FlexJobs',
                url: 'https://www.flexjobs.com/remote-jobs/computer-it',
                description: 'Verified flexible and remote positions',
                jobTypes: 'IT, Programming, Database, Security'
            },
            {
                name: 'Indeed Remote',
                url: 'https://www.indeed.com/q-Remote-Software-Developer-jobs.html',
                description: 'Large job aggregator with remote filter',
                jobTypes: 'All tech roles'
            },
            {
                name: 'LinkedIn Jobs',
                url: 'https://www.linkedin.com/jobs/remote-software-engineer-jobs/',
                description: 'Professional network job board',
                jobTypes: 'Enterprise, Mid-level, Senior roles'
            },
            {
                name: 'Stack Overflow Jobs',
                url: 'https://stackoverflow.com/jobs/remote-developer-jobs',
                description: 'Developer-focused job board',
                jobTypes: 'Developer, DevOps, Architecture'
            },
            {
                name: 'Toptal',
                url: 'https://www.toptal.com/talent/apply',
                description: 'Freelance platform for top 3% talent',
                jobTypes: 'Freelance, Contract, High-skill'
            },
            {
                name: 'Upwork',
                url: 'https://www.upwork.com/freelance-jobs/programming/',
                description: 'Freelance marketplace',
                jobTypes: 'Freelance, Short-term, Long-term contracts'
            },
            {
                name: 'Remote.com',
                url: 'https://remote.com/remote-jobs',
                description: 'Global remote employment platform',
                jobTypes: 'Full-time remote positions'
            },
            {
                name: 'Remotive',
                url: 'https://remotive.io/',
                description: 'Remote tech job board and community',
                jobTypes: 'Tech, Marketing, Design, Support'
            },
            {
                name: 'NoDesk',
                url: 'https://nodesk.co/remote-work/',
                description: 'Remote work resources and jobs',
                jobTypes: 'Digital nomad friendly positions'
            },
            {
                name: 'JustRemote',
                url: 'https://justremote.co/remote-developer-jobs',
                description: 'Exclusively remote job listings',
                jobTypes: 'Developer, Designer, Manager'
            },
            {
                name: 'Working Nomads',
                url: 'https://www.workingnomads.co/jobs',
                description: 'Curated remote job list',
                jobTypes: 'Development, DevOps, Product'
            },
            {
                name: 'Dice',
                url: 'https://www.dice.com/jobs?q=remote',
                description: 'Tech-specific job board',
                jobTypes: 'IT, Software, Data, Cybersecurity'
            },
            {
                name: 'Hired',
                url: 'https://hired.com/',
                description: 'Marketplace for tech talent',
                jobTypes: 'Software Engineering, Product, Data'
            },
            {
                name: 'Arc.dev',
                url: 'https://arc.dev/remote-jobs',
                description: 'Remote developer jobs platform',
                jobTypes: 'Software Development, Full-time remote'
            },
            {
                name: 'Turing',
                url: 'https://www.turing.com/jobs',
                description: 'AI-powered developer jobs platform',
                jobTypes: 'Remote software engineering'
            },
            {
                name: 'GitHub Jobs',
                url: 'https://github.com/topics/remote-jobs',
                description: 'Developer community job board',
                jobTypes: 'Open source, Development'
            },
            {
                name: 'Crossover',
                url: 'https://www.crossover.com/jobs',
                description: 'High-paying remote tech jobs',
                jobTypes: 'Senior engineering, Architecture'
            },
            {
                name: 'Remote Tech Jobs',
                url: 'https://www.remotetechjobs.com/',
                description: 'Dedicated remote tech positions',
                jobTypes: 'All tech roles, worldwide'
            },
            {
                name: 'Pangian',
                url: 'https://pangian.com/job-travel-remote/',
                description: 'Global remote job network',
                jobTypes: 'Tech, Marketing, Sales'
            },
            {
                name: 'Remote Leaf',
                url: 'https://remoteleaf.com/',
                description: 'Hand-picked remote jobs',
                jobTypes: 'Software, Design, Marketing'
            },
            {
                name: 'Europe Remotely',
                url: 'https://europeremotely.com/',
                description: 'Remote jobs for European timezone',
                jobTypes: 'EU-friendly remote positions'
            }
        ];
    }

    async handleJobSearch(taskDescription, context) {
        console.log('Handling job search task');
        
        const jobSites = this.getTechRemoteJobSites();
        const searchQueries = this.extractSearchQueries(taskDescription);
        
        const plan = {
            steps: []
        };
        
        // Create search plan for top 5 sites
        for (let i = 0; i < Math.min(5, jobSites.length); i++) {
            const site = jobSites[i];
            plan.steps.push(
                {
                    action: 'new_tab',
                    description: `Open ${site.name}`
                },
                {
                    action: 'navigate',
                    url: site.url,
                    description: `Go to ${site.name}`
                },
                {
                    action: 'wait',
                    duration: 2000,
                    description: 'Wait for page load'
                },
                {
                    action: 'analyze',
                    description: 'Analyze job listings'
                }
            );
        }
        
        return {
            success: true,
            plan,
            message: 'Job search plan created'
        };
    }

    async handleDataCollection(taskDescription, context) {
        console.log('Handling data collection task');
        
        return {
            success: true,
            message: 'Data collection initiated'
        };
    }

    async handleFormAutomation(taskDescription, context) {
        console.log('Handling form automation task');
        
        return {
            success: true,
            message: 'Form automation ready'
        };
    }

    async handleGeneralTask(taskDescription, context) {
        console.log('Handling general task');
        
        return {
            success: true,
            message: 'General task processed'
        };
    }

    extractSearchQueries(taskDescription) {
        const queries = [];
        const keywords = ['developer', 'engineer', 'programmer', 'remote', 'tech'];
        
        keywords.forEach(keyword => {
            if (taskDescription.toLowerCase().includes(keyword)) {
                queries.push(keyword);
            }
        });
        
        return queries.length > 0 ? queries : ['remote software developer'];
    }
}

// Export for use in extension
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TaskHandlers;
}