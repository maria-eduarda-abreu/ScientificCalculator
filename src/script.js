// Elementos da UI
const resultElement = document.getElementById('result');
const explanationBox = document.getElementById('explanation-box');
const explainBtn = document.getElementById('explain-btn');

// Estado da calculadora
let currentExpression = '';
let resultDisplayed = false;
let isCalculating = false;

// Mapeamento de funções para a lógica de cálculo
const scientificFunctions = {
    'sin': 'Math.sin(',
    'cos': 'Math.cos(',
    'tan': 'Math.tan(',
    'log': 'Math.log10(',
    'sqrt': 'Math.sqrt(',
    'pow': '**',
    'exp': '*10**',
    'pi': 'Math.PI'
};

// Estado do Gemini API
let isApiCallInProgress = false;

/**
 * Lida com a entrada do usuário (números e operadores).
 * @param {string} input - O valor do botão clicado.
 */
function handleInput(input) {
    if (isApiCallInProgress) return;
    // Limpa o display se um novo cálculo for iniciado
    if (resultDisplayed) {
        currentExpression = '';
        resultDisplayed = false;
    }

    // Lida com a função de apagar
    if (input === 'backspace') {
        currentExpression = currentExpression.slice(0, -1);
        resultElement.textContent = currentExpression || '0';
        return;
    }

    // Adiciona o valor à expressão atual
    if (input === 'x') {
        input = '*';
    } else if (input === '÷') {
        input = '/';
    }
    currentExpression += input;
    resultElement.textContent = currentExpression;
}

/**
 * Lida com a entrada de funções científicas.
 * @param {string} funcName - O nome da função (ex: 'sin', 'log').
 */
function handleFunction(funcName) {
    if (isApiCallInProgress) return;
    if (resultDisplayed) {
        currentExpression = '';
        resultDisplayed = false;
    }
    
    // Adiciona a função ao display
    if (funcName === 'pi') {
        currentExpression += scientificFunctions[funcName];
    } else if (funcName === 'pow' || funcName === 'exp') {
        currentExpression += scientificFunctions[funcName];
    } else {
        currentExpression += scientificFunctions[funcName];
    }
    resultElement.textContent = currentExpression;

    // Chama a função Gemini para resumir o conceito, exceto para 'pi', 'pow' e 'exp'
    if (funcName !== 'pi' && funcName !== 'pow' && funcName !== 'exp') {
        handleSummarizeConcept(funcName);
    }
}

/**
 * Calcula o resultado da expressão atual.
 */
function calculate() {
    if (isApiCallInProgress) return;
    try {
        // Remove espaços em branco
        let expressionToEvaluate = currentExpression.replace(/\s/g, '');

        // Lida com a notação de expoente
        expressionToEvaluate = expressionToEvaluate.replace(/(\d+)e(\d+)/g, '$1*10**$2');

        // Avalia a expressão com segurança
        const result = eval(expressionToEvaluate);

        // Exibe o resultado e lida com números muito grandes
        resultElement.textContent = result.toString().slice(0, 15);
        currentExpression = result.toString();
        resultDisplayed = true;
    } catch (error) {
        resultElement.textContent = 'Erro';
        currentExpression = '';
        resultDisplayed = true;
        console.error('Erro de cálculo:', error);
    }
}

/**
 * Limpa o display e a expressão atual.
 */
function clearDisplay() {
    if (isApiCallInProgress) return;
    currentExpression = '';
    resultElement.textContent = '0';
    explanationBox.innerHTML = '<p class="text-gray-500">A sua explicação vai aparecer aqui. Clique num botão para começar!</p>';
    resultDisplayed = false;
}

// --- Funções da Gemini API ---

/**
 * Lida com a chamada da API Gemini para explicar o cálculo.
 */
async function handleExplainCalculation() {
    if (isApiCallInProgress) return;
    if (!currentExpression || currentExpression === '0' || resultDisplayed === false) {
        explanationBox.innerHTML = '<p class="text-gray-500">Por favor, faça um cálculo primeiro.</p>';
        return;
    }

    isApiCallInProgress = true;
    explainBtn.disabled = true;
    explainBtn.textContent = 'A gerar...';

    explanationBox.innerHTML = '<p class="text-center">A obter a explicação...</p>';
    const prompt = `Explica este cálculo passo a passo: ${currentExpression}`;
    
    let retryCount = 0;
    const maxRetries = 5;
    let responseText = "Erro ao obter a explicação.";
    
    while (retryCount < maxRetries) {
        try {
            const chatHistory = [];
            chatHistory.push({ role: "user", parts: [{ text: prompt }] });
            const payload = { contents: chatHistory };
            const apiKey = "";
            const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;
            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (response.ok) {
                const result = await response.json();
                if (result.candidates && result.candidates.length > 0 &&
                    result.candidates[0].content && result.candidates[0].content.parts &&
                    result.candidates[0].content.parts.length > 0) {
                    responseText = result.candidates[0].content.parts[0].text;
                    break; // Sai do loop se a chamada for bem-sucedida
                }
            }
        } catch (error) {
            console.error('Erro na chamada da API (tentativa ${retryCount + 1}):', error);
        }
        
        retryCount++;
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, retryCount) * 1000)); // Espera exponencial
    }
    
    explanationBox.textContent = responseText;
    
    isApiCallInProgress = false;
    explainBtn.disabled = false;
    explainBtn.textContent = 'Explicar Cálculo ✨';
}

/**
 * Lida com a chamada da API Gemini para resumir um conceito matemático.
 * @param {string} concept - O conceito a ser explicado.
 */
async function handleSummarizeConcept(concept) {
    if (isApiCallInProgress) return;
    isApiCallInProgress = true;

    explanationBox.innerHTML = `<p class="text-center">A obter a explicação para '${concept}'...</p>`;
    const prompt = `Explica o conceito da função ${concept} em matemática de forma simples e clara. Responde em português.`;
    
    let retryCount = 0;
    const maxRetries = 5;
    let responseText = "Erro ao obter a explicação.";
    
    while (retryCount < maxRetries) {
        try {
            const chatHistory = [];
            chatHistory.push({ role: "user", parts: [{ text: prompt }] });
            const payload = { contents: chatHistory };
            const apiKey = "";
            const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;
            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (response.ok) {
                const result = await response.json();
                if (result.candidates && result.candidates.length > 0 &&
                    result.candidates[0].content && result.candidates[0].content.parts &&
                    result.candidates[0].content.parts.length > 0) {
                    responseText = result.candidates[0].content.parts[0].text;
                    break; // Sai do loop se a chamada for bem-sucedida
                }
            }
        } catch (error) {
            console.error('Erro na chamada da API (tentativa ${retryCount + 1}):', error);
        }
        
        retryCount++;
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, retryCount) * 1000)); // Espera exponencial
    }
    
    explanationBox.textContent = responseText;
    
    isApiCallInProgress = false;
}

// Modifica os botões de funções científicas para chamar a nova função
// Este bloco de código foi removido pois estava a causar um conflito
/*
document.querySelectorAll('button[onclick*="handleFunction"]').forEach(button => {
    const funcName = button.textContent.trim();
    if (['sin', 'cos', 'tan', 'log', 'sqrt', 'pow', 'exp'].includes(funcName)) {
        button.onclick = () => {
            handleFunction(funcName);
        };
    }
});
*/