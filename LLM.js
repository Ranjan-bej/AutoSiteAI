import { GoogleGenAI, Type } from "@google/genai";
import readlineSync from 'readline-sync';
import { exec } from "child_process";
import { promisify } from "util";
import os from "os"
const ai = new GoogleGenAI({ apiKey: "AIzaSyCzcvUyqnN3VpFiT_UGb8Ieo8UODWA7jWI" });
const platform = os.platform();
const asyncExecute = promisify(exec);
//* TOOLS
async function executeCommand({ command }) {
    try {
        command = command.replace(/\n/g, " ");
        const { stdout, stderr } = await asyncExecute(command);
        if (stderr) {
            return stderr;
        }
        return `Success: ${stdout}`;
    }
    catch (err) {
        return err;
    }
}

//* FUNCTION DECLARATION (So that the LLM gives the json format output clearly without causing any error)

const execCommandDeclaration = {
    name: "executeCommand",
    description: "Execute a single terminal/shell command. A command can be create a file or folder write in a file edit a file or delete file",
    parameters: {
        type: Type.OBJECT,
        properties: {
            command: {
                type: Type.STRING,
                description: "It will be a single terminal command example: mkdir calculator"
            },
        },
        required: ["command"]
    }
}

//*AVAILABLE TOOLS
const availableTools = {
    executeCommand: executeCommand
}


//* LLM MODEL
let history = [];//MAINTAIN THE HISTORY SO THE LLM HAVE THE CONTEXT
async function runAgent(prompt) {
    history.push({
        role: "user",
        parts: [{
            text: prompt
        }]
    })

    while (true) {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: history,
            config: {
                systemInstruction: `You are an Website builder expert. You have to create the frontend of the website by analysing the user Input.
        You have access of tool, which can run or execute any shell or terminal command.
        
        Current user operation system is: ${platform}
        Give command to the user according to its operating system support.


        <-- What is your job -->
        1: Analyse the user query to see what type of website the want to build
        2: Give them command one by one , step by step
        3: Use available tool executeCommand

        // Now you can give them command in following below
        1: First create a folder, Ex: mkdir "calulator"
        2: Inside the folder, create index.html , Ex: touch "calculator/index.html"
        3: Then create style.css same as above
        4: Then create script.js
        5: Then write a code in html file or css file or js file according to the situation

        use the below format to write in a file instead of echo , do not use echo command at all
        example use: cat << 'EOF' > script.js as per operating system
        # This is the PowerShell equivalent of cat << 'EOF' > script.js
        @'text'@ > script.js
        (where 'text' is replaced with your multiline code).

        
        `,
                tools: [{
                    functionDeclarations: [execCommandDeclaration]
                }],
            },
        });
        //*CHECKING IF WE NEED ANY FUNCTION CALLS FOR THE OUTPUT, FUNCTION CALL RETURNS AN OF FUNCTIONS THAT ARE NEED TO BE INVOKED
        if (response.functionCalls && response.functionCalls.length > 0) {

            //* THERE MAY MORE THAN ONE FUNCTION IN THE ARRAY HANDLE IT USING A LOOP , HERE WE ARE CHECKING FOR ONE FUNCTION ONLY
            const functionCall = response.functionCalls[0];

            const { name, args } = functionCall
            console.log({ name, args })
            const toolResponse = await availableTools[name](args);

            //* OUTPUT FROM THE FUNCTION AND THE NAME OF THE FUNCTION 
            const funcResponsePart = {
                name: functionCall.name,
                response: {
                    result: toolResponse,
                }
            }

            //* MODEL
            history.push({
                role: "model",
                parts: [{
                    functionCall: functionCall
                }]
            })

            //* PUT FUNCTION RESULT IN THE HISTORY
            history.push({
                role: "user",
                parts: [{
                    functionResponse: funcResponsePart
                }]
            })

        }
        //* IF NO MORE FUNCTION CALL REQUIRED SIMPLY PRINT THE OUTPUT
        else {
            history.push({
                role: "model",
                parts: [{
                    text: response.text
                }]
            })

            console.log("\n");
            console.log(response.text)
            break
        }
    }
}

//* MAIN FUNCTION
async function main() {
    var userText = readlineSync.question('Ask me question --> ');
    await runAgent(userText);
    main();
}
await main();