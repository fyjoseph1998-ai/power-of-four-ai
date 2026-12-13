# Power of Four AI — protótipo inicial

Este é o primeiro protótipo visual da plataforma. Ele ainda não tem login real, banco de dados, rastreamento persistente, quizzes funcionais, certificados ou tutor de IA. Essas partes serão construídas nas próximas etapas com Supabase e uma API de IA.

## Requisitos
- Windows 10/11
- Node.js versão LTS
- Visual Studio Code

## Como iniciar
1. Instale o Node.js LTS em https://nodejs.org/
2. Instale o Visual Studio Code em https://code.visualstudio.com/
3. Extraia o ZIP para uma pasta, por exemplo `C:\AI-Learning-Hub`.
4. Abra essa pasta no VS Code.
5. No VS Code, abra Terminal > New Terminal.
6. Execute:

```bash
npm install
npm run dev
```

7. Abra `http://localhost:3000` no navegador.

Para parar o servidor, volte ao terminal e pressione `Ctrl + C`.

## Próximas etapas
1. Definir o nome e identidade visual finais.
2. Criar projeto Supabase e tabelas de usuários, cursos, aulas, progresso, quizzes e certificados.
3. Implementar cadastro/login e permissões de administrador/aluno.
4. Registrar tempo ativo de estudo e progresso por aula.
5. Implementar quizzes e notas.
6. Gerar certificados com critérios de conclusão.
7. Integrar tutor de IA com chave de API protegida no servidor.
8. Publicar na Vercel.

## Importante
Não coloque chaves secretas no código do navegador nem publique dados pessoais dos alunos. O protótipo atual usa conteúdo de demonstração.
