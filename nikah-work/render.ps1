$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -Path (Resolve-Path 'nikah-work/NikahArtwork.cs') -ReferencedAssemblies System.Drawing
[NikahArtwork]::Render('C:\Users\Admin\Downloads\Asset 2@500x.png',(Resolve-Path 'nikah-work/wash.png').Path,'D:\Works\Invitations\Rabab rangwala wedding\Stock\Niqah (2).jpg','D:\Works\Invitations\Rabab rangwala wedding\Stock\Niqah (1).jpg','C:\Users\Admin\Documents\ChatGPT\wedding site\Nikah-Announcement-720x1280.png')
